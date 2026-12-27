// The repair engine at work (S3, PLAN §118.5, §118.9): it mends the piece ahead of it and rolls on over new track; worn track under it, at the end of a line and behind
// it too; by hand where it has no room; by hand what a standing train keeps it from; it waits for iron and for green, claims what it works on, gets out of the way on a single line, stands still when done; it takes no wagons and has no route.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { STOCK, TRACK } from '../../sim/data.js';
import { layPath } from '../../sim/track/lay.js';
import { plen } from '../../sim/rail/path.js';
import { PIECES } from '../../sim/track/bits.js';
import { touching } from './layouts.js';
import { play } from './autoplayer.js';
import { oldTrain } from './oldworks.js';

const run = (w, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; };
const land = () => { const m = new TileMap(128, 64); m.heights.fill(4); m.sites = { villages: [], industries: [] }; return m; };
function setup(steps = '80S', x0 = 5) {
  const w = new World('crane', { map: land() }); w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
  layPath(w.track, { x: x0, y: 20, side: 2, h: 0, z: 16 }, steps);
  const d = w.stations.addDepot(x0, 20), key = (x, y = 20, p = 0) => w.trains.key(x, y, p), wear = (a, b, v, y = 20) => { for (let x = a; x <= b; x++) w.wear.set(key(x, y), TRACK.life * v); };
  const job = (tr, a, b) => { for (let x = a; x <= b; x++) assert.ok(w.repair.add(tr, key(x)), `piece ${x}`); };
  return { w, d, key, wear, job };
}
/** Runs until the job is done; every piece mended must lie ahead of the head, touch no train, and be claimed. Returns how many it mended by hand. */
function watch(w, tr, n = 20000, more = () => false) {
  let hand = 0, last = null;
  run(w, n, () => {
    if (last && !tr.job.has(last.key)) { if (last.hand) hand++; last = null; }
    const s = w.repair.spot(tr); last = s;
    if (s && !s.hand) { assert.equal(w.claims.res.get(s.key), tr.id, 'claimed'); assert.equal(w.trains.occ.has(s.key), false, 'nobody on it'); assert.ok(plen(tr.path.at(-1)) - tr.d <= 0.151); }
    return !tr.job.size || more();
  });
  if (last?.hand && !tr.job.has(last.key)) hand++;
  return hand;
}

test('it mends the piece ahead of it, one by one, rolls on over the new track, takes the iron it said, and stands still', () => {
  const { w, d, key, wear, job } = setup(); wear(30, 50, 0.8); const tr = w.trains.buy(d.id, 'crane', []); assert.ok(tr.id, tr.why); job(tr, 30, 50);
  const need = w.repair.need(tr), iron = w.stores.have.iron, seen = []; assert.ok(Math.abs(need - 21 * 0.8 * TRACK.repair.iron) < 0.01);
  assert.equal(watch(w, tr, 9000, () => { const n = 21 - tr.job.size; if (n && seen.length < n) { seen.push(tr.path.at(-1).x); assert.ok(!tr.job.has(key(tr.path.at(-1).x)), 'what it stands on is new'); } return false; }), 0);
  assert.equal(tr.job.size, 0); for (let x = 30; x <= 50; x++) assert.ok(w.wear.of(key(x)) < 0.05, `piece ${x}`); assert.ok(seen.every((x, i) => !i || x >= seen[i - 1]), `${seen}`);
  assert.ok(Math.abs(iron - w.stores.have.iron - need) < 0.6); const q = tr.path.at(-1), at = [q.x, tr.d]; run(w, 1200); assert.deepEqual([tr.path.at(-1).x, tr.d, tr.v, tr.hold, tr.depotRun], [...at, 0, false, ''], 'it stands where it was done'); assert.equal(w.stuck.list.length, 0, 'no alert');
  w.orders.toDepot(tr); run(w, 6000, () => w.storage.has(tr)); assert.deepEqual(w.storage.at(d.id), [tr], 'sent home it is stored'); assert.equal(w.trains.occ.size, 0);
});

test('worn track under it when it starts, in the depot, behind it and up to the buffers: it moves off it and comes back', () => {
  const { w, d, key, wear } = setup(); wear(5, 12, 0.6); wear(80, 84, 0.6); const tr = w.trains.buy(d.id, 'crane', []), ks = [...w.wear.tonnes.keys()].filter(k => w.wear.of(k) > 0.5);
  for (const k of ks) assert.ok(w.repair.add(tr, k)); assert.equal(watch(w, tr), 0, 'all with the crane'); assert.equal(tr.job.size, 0); for (const k of ks) assert.ok(w.wear.of(k) < 0.05);
});

test('only the track it stands on, in the middle of a line: off it, back, done', () => {
  const { w, d, key, wear, job } = setup(), tr = w.trains.buy(d.id, 'crane', []); wear(40, 45, 0.6); job(tr, 45, 45); run(w, 5000, () => !tr.job.size); tr.depotRun = ''; tr.hold = true; run(w, 50);
  const at = tr.path.at(-1).x; assert.ok(w.repair.add(tr, key(at))); assert.equal(watch(w, tr, 3000), 0); assert.equal(tr.job.size, 0); assert.ok(w.wear.of(key(at)) < 0.05);
});

test('without room either way it mends by hand', () => {
  const { w, d, key, wear } = setup('2S'), tr = w.trains.buy(d.id, 'crane', []); assert.ok(tr.id, tr.why); wear(5, 6, 0.6); assert.ok(w.repair.add(tr, key(5)) && w.repair.add(tr, key(6)));
  run(w, 200, () => w.repair.spot(tr)); assert.equal(w.repair.spot(tr)?.hand, true); assert.equal(w.repair.state(tr), 'work'); run(w, 10); assert.equal(w.stuck.list.length, 0, 'no alert');
  run(w, 3000, () => !tr.job.size); assert.equal(tr.job.size, 0); assert.ok(w.wear.of(key(5)) < 0.05 && w.wear.of(key(6)) < 0.05);
});

test('selected under it while it runs: it stops, comes back and does it; without iron it waits at the work', () => {
  const { w, d, key, wear, job } = setup(), tr = w.trains.buy(d.id, 'crane', []); wear(20, 60, 0.6); job(tr, 60, 60); run(w, 3000, () => tr.path.at(-1).x === 45 && tr.v > 0); w.repair.clear(tr);
  assert.ok(w.repair.add(tr, key(44)) && w.repair.add(tr, key(25))); watch(w, tr, 9000); assert.equal(tr.job.size, 0); assert.ok(w.wear.of(key(44)) < 0.05 && w.wear.of(key(25)) < 0.05);
  job(tr, 30, 34); w.stores.have.iron = 0; run(w, 4000); assert.equal(tr.job.size, 5); assert.equal(w.repair.state(tr), 'iron'); assert.equal(w.claims.res.get(w.repair.spot(tr).key), tr.id, 'nobody else comes there');
  w.stores.have.iron = 10; run(w, 1500, () => !tr.job.size); assert.equal(tr.job.size, 0);
});

test('running backwards, at a switch and on both its ways', () => {
  const { w, d, key, wear } = setup('30S'); layPath(w.track, { x: 25, y: 20, side: 2, h: 0, z: 16 }, 'R 12S'); const tr = w.trains.buy(d.id, 'crane', []);
  for (const e of w.graph.edges.values()) for (const [x, y, p] of e.pieces) if (x >= 22 && x <= 29) w.wear.set(w.trains.key(x, y, p), TRACK.life * 0.7);
  const ks = [...w.wear.tonnes.keys()].filter(k => w.wear.of(k) > 0.5); assert.ok(ks.length > 10 && [...w.graph.nodes.values()].some(n => n.kind === 'switch'), 'a switch'); for (const k of ks) assert.ok(w.repair.add(tr, k));
  assert.equal(watch(w, tr), 0); assert.equal(tr.job.size, 0); for (const k of ks) assert.ok(w.wear.of(k) < 0.05, `${k}`);
  w.orders.toDepot(tr); run(w, 5000, () => w.storage.has(tr)); assert.ok(w.storage.has(tr));
});

test('another train is not run into; what lies under one that stands in the way is mended by hand, under one that runs it is not', () => {
  const { w, d, key, wear, job } = setup(), o = w.trains.buy(d.id, 'tank', []), s = w.stations.add(40, 20, 4), far = w.stations.add(70, 20, 4); w.orders.set(o, [{ id: s.id }, { id: far.id }]); run(w, 4000, () => o.station && o.v === 0); o.hold = true; const at = o.path.at(-1).x;
  const tr = w.trains.buy(d.id, 'crane', []); wear(at - 6, at + 3, 0.7); wear(60, 60, 0.7); job(tr, at - 6, at + 3); job(tr, 60, 60); let hand = new Set(), last = null;
  run(w, 6000, () => { assert.equal(touching(w).length, 0); const q = w.repair.spot(tr); if (q) assert.ok(!q.hand || o.v === 0); if (last && !tr.job.has(last.key) && last.hand) hand.add(last.key); last = q; return tr.job.size === 1; });
  assert.deepEqual([...tr.job.keys()], [key(60)], 'too far to walk'); assert.ok(hand.size >= 4 && hand.has(key(at)), `${hand.size} by hand`); run(w, 500); assert.equal(tr.job.size, 1); assert.ok(tr.path.at(-1).x < at - 1);
  o.hold = false; o.wait = 0; o.at = 1; w.orders.replan(o); run(w, 9000, () => !tr.job.size); assert.equal(tr.job.size, 0);
});

test('a job past a red signal waits for green', () => {
  const { w, d, key, wear, job } = setup(), o = w.trains.buy(d.id, 'tank', []), s = w.stations.add(60, 20, 4); w.orders.set(o, [{ id: s.id }]); run(w, 4000, () => o.station && o.v === 0); o.hold = true;
  w.signals.add(40, 20, 0, PIECES[0].sides.find(q => w.graph.at.get(key(40)).e.pieces.find(([x]) => x === 40)[3] !== q), 'block'); const tr = w.trains.buy(d.id, 'crane', []); wear(41, 41, 0.7); job(tr, 41, 41);
  run(w, 5000, () => tr.v === 0 && tr.path.at(-1).x === 40); run(w, 300); assert.equal(tr.path.at(-1).x, 40); assert.equal(tr.job.size, 1, 'the block is taken'); assert.equal(w.repair.spot(tr), null);
  w.claims.release(o); w.trains.list.delete(o.id); run(w, 600, () => !tr.job.size); assert.equal(tr.job.size, 0);
});

test('on a single line it gets out of the way of the train it meets, and finishes its work', () => {
  for (const end of ['depot', 'far']) {
    const { w, d, wear, job } = setup('90S'), a = w.stations.add(12, 20, 4), b = w.stations.add(82, 20, 4), o = w.trains.buy(d.id, 'tank', ['coach']); w.orders.set(o, [{ id: a.id }, { id: b.id }]); run(w, 6000, () => o.station === b.id);
    if (end === 'far') run(w, 6000, () => o.station === a.id && o.v === 0);
    const tr = w.trains.buy(d.id, 'crane', []); assert.ok(tr.id, `${end}: ${tr.why}`); wear(40, 60, 0.7); job(tr, 40, 60); let calls = 0, was = o.station, stands = 0, most = 0;
    run(w, 30000, () => { if (o.station && o.station !== was) calls++; was = o.station; stands = o.v ? 0 : stands + 1; most = Math.max(most, stands); if (!tr.job.size && !tr.depotRun && !w.storage.has(tr)) w.orders.toDepot(tr); return calls > 7 && w.storage.has(tr); });
    assert.equal(tr.job.size, 0, `${end}: all mended`); assert.ok(w.storage.has(tr), `${end}: home`); assert.ok(calls > 7 && most < 1500, `${end}: ${calls} calls, stood ${most} steps`); assert.equal(w.stuck.list.length, 0);
  }
});

test('no wagons, no route, no works wagon in the store; old trains keep theirs, copies leave it out', () => {
  const { w, d } = setup(); assert.equal(w.trains.buy(d.id, 'crane', ['coach']).why, 'tooLong'); assert.equal(w.trains.buy(d.id, 'tank', ['works']).why, 'old'); assert.equal(w.trains.list.size, 0); assert.ok(STOCK.wagons.works.old);
  const tr = w.trains.buy(d.id, 'crane', []), s = w.stations.add(40, 20, 4); w.orders.set(tr, [{ id: s.id }]); w.orders.add(tr, s.id); w.orders.addVia(tr, 30, 20, 0); assert.equal(tr.orders.length, 0);
  assert.equal(w.trains.recompose(tr.id, ['coach']).why, 'tooLong'); run(w, 300); assert.equal(tr.v, 0, 'it waits for work'); assert.equal(w.stuck.list.length, 0); assert.ok(w.trains.sell(tr.id));
  const o = oldTrain(w, d.id, 'tank', ['coach', 'works']); assert.equal(w.trains.recompose(o.id, ['works', 'works']).why, 'old'); const r = w.trains.recompose(o.id, ['works', 'coach']).tr; assert.ok(r, 'it keeps it'); run(w, 10);
  w.orders.set(r, [{ id: s.id }]); run(w, 3000, () => r.station); const c = w.trains.clone(r.id); assert.deepEqual(c.wagons, ['coach'], c.why); assert.equal(c.orders.length, 1);
});

test('a save in the middle of the work, and on its way out of the way, goes on the same', () => {
  const { w, d, wear, job } = setup('90S'), a = w.stations.add(12, 20, 4), b = w.stations.add(82, 20, 4), o = w.trains.buy(d.id, 'tank', ['coach']); w.orders.set(o, [{ id: a.id }, { id: b.id }]); run(w, 6000, () => o.station === b.id);
  const tr = w.trains.buy(d.id, 'crane', []); wear(40, 60, 0.7); job(tr, 40, 60); let n = 0;
  for (const when of [() => w.repair.spot(tr) && tr.mending === 5, () => tr.any && tr.v > 0, () => tr.wait && tr.any]) {
    if (run(w, 20000, when) === 20000) continue; n++; const v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), land()); for (const q of [w, v]) run(q, 400); assert.equal(JSON.stringify(v.toSave().game), JSON.stringify(w.toSave().game));
  }
  assert.ok(n > 1, `${n} moments`);
});

test('it goes home to the depot it is sent to, not to a nearer one', () => {
  const { w, d, wear, job } = setup('90S'), far = w.stations.addDepot([...w.graph.nodes.values()].filter(n => n.kind === 'end').map(n => n.ends[0].x).find(x => x > 50), 20); assert.ok(far.id, far.why);
  const tr = w.trains.buy(d.id, 'crane', []); wear(84, 86, 0.7); job(tr, 84, 86); run(w, 9000, () => !tr.job.size); assert.equal(tr.job.size, 0); w.orders.toDepot(tr, d.id); run(w, 9000, () => w.storage.has(tr)); assert.deepEqual(w.storage.at(d.id), [tr]); assert.deepEqual(w.storage.at(far.id), []);
});

test('two trains on a single line: they wait for it, all is mended in one go, and they earn nearly what they did', () => {
  const { w, a } = play('d1', 5, { grow: true }), crane = w.trains.all().find(t => t.loco === 'crane'); assert.ok(a.lines[0].grown && crane);
  assert.ok(w.office.mended > 150, `${w.office.mended} mended`); assert.ok(w.wear.stages[3] < 5, `worn out: ${w.wear.stages}`); assert.equal(w.stuck.list.length, 0); const m = w.money.total; assert.ok(m.fares > 150000, `fares ${m.fares}`);
});

// Found in whole games (S7). Two trains, two platforms at both ends: the engine let others by for ever, for one of them was always coming; and worn track at the buffers behind two platforms with a train at each could not be got at.
for (const x of [16, 22, 28]) test(`two trains by turns on a single line, worn track at the buffers past their platforms (${x}): the engine gets its turn at any moment, and nobody waits long`, () => {
  for (const delay of [0, 300, 600, 900, 1200, 1500, 1800, 2100]) {
    const { w, d, wear, job } = setup('90S', 5), a = w.stations.add(x, 20, 8), b = w.stations.add(78, 20, 6), o = w.trains.buy(d.id, 'tank', ['coach', 'coach']); assert.ok(a.id && b.id && o.id);
    for (const s of [a, b]) { const p = [-1, 1].flatMap(q => [1, 2].map(n => [q, n])).find(([q, n]) => { const r = w.builder.planTracks(s.id, q, n, true); return !r.why && r.throat?.joined === 2; }); assert.ok(p, 'room for a second track'); assert.ok(!w.builder.addTracks(s.id, p[0], p[1], true).why); }
    w.orders.set(o, [{ id: a.id }, { id: b.id }]); run(w, 3000, () => o.station === b.id); const t = w.trains.clone(o.id); assert.ok(t.id, t.why); t.at = 1; run(w, 6000 + delay);
    const c = w.stations.addDepot(94, 20), tr = w.trains.buy(c.id, 'crane', []); assert.ok(tr.id, `${c.why} ${tr.why}`); wear(6, 9, 0.7); job(tr, 6, 9);
    let most = 0; const still = new Map(), n = run(w, 9000, () => { for (const q of [o, t]) { still.set(q.id, q.v ? 0 : (still.get(q.id) || 0) + 1); most = Math.max(most, still.get(q.id)); } return !tr.job.size; });
    assert.equal(tr.job.size, 0, `after ${delay}: all mended`); assert.ok(n < 6000 && most < 900, `after ${delay}: ${n} steps, a train stood ${most}`); assert.equal(w.stuck.list.length, 0);
  }
});

// Found in world h1 (S7): a train at red just within the 120 tiles it sees ahead counted as coming, though it stood there because of the engine.
test('it lets nobody by who stands at red because of it: they would wait for each other', () => {
  const { w, d } = setup('100S R 2S R 2S R 2S R 80S'), a = w.stations.add(12, 20, 4), o = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(o.id);
  const e = [...w.graph.edges.values()].sort((p, q) => q.len - p.len)[0], at = k => e.pieces[k][0] === 24 && e.pieces[k][1] === 20, i = e.pieces.findIndex((_, k) => at(k)), up = e.pieces[i + 1][0] > 24, line = up ? e.pieces : [...e.pieces].reverse();      // from the start on
  const end = line.at(-1), b = w.stations.add(end[0] + 8, end[1], 4), c = w.stations.addDepot(end[0], end[1]); assert.ok(b.id && c.id, `${b.why} ${c.why}`);
  w.orders.set(o, [{ id: a.id }, { id: b.id }]); const s24 = line.find(q => q[0] === 24 && q[1] === 20); assert.ok(!w.signals.whyNot(24, 20, 0, 0) && !w.signals.whyNot(24, 20, 0, 2)); w.signals.add(24, 20, 0, 0, 'block'); assert.ok(s24);
  run(w, 9000, () => o.station === a.id && o.v === 0); const tr = w.trains.buy(c.id, 'crane', []); assert.ok(tr.id, tr.why); const n0 = line.findIndex(q => q[0] === 24 && q[1] === 20);
  for (let k = n0 + 90; k < line.length - 14; k += 2) { const key = w.trains.key(line[k][0], line[k][1], line[k][2]); w.wear.set(key, TRACK.life * 0.7); assert.ok(w.repair.add(tr, key)); }
  let idle = 0, most = 0, red = 0; run(w, 20000, () => { const waits = o.behind === tr.id && o.v === 0; if (waits) red++; idle = tr.v === 0 && w.repair.state(tr) === 'way' && waits ? idle + 1 : 0; most = Math.max(most, idle); return !tr.job.size; });
  assert.equal(tr.job.size, 0); assert.ok(red > 500, `the train waits at red for it (${red})`); assert.ok(most < 60, `it stood ${most} steps for one that waits for it`);
});
