// The long wagons (PLAN §55): two bays each. Hoppers are filled one after another and emptied from the last, bundles lie a layer
// at a time; the machinery stays inside its station, whichever way the train faces; nothing gets lost; trains far longer than
// the station are served; doors at both ends; models, turntable and saves (the v31 migration in the middle of loading).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';
import { CARGO, STOCK } from '../../sim/data.js';
import { baysOf, bayFill, bayToFill, bayToEmpty, bundleAt } from '../../sim/rail/bays.js';
import { HOPPER_BAY } from '../../models/wagons/hopper.js';
import { TIMBER_BAY } from '../../models/wagons/timber.js';
import { MODELS } from '../../models/index.js';
import { halfOf, sizeOf, turnHtml } from '../../ui/turntable.js';

function setup(from, wagons, loco = 'heavy') {
  const wood = from === 'sawmill', map = new TileMap(144, 48); map.heights.fill(4);
  map.sites = { villages: [], industries: [{ id: 0, type: from, x: 34, y: 17, w: 8, h: 4, rot: 0, z: 4, track: [34, 20, 41, 20] }, { id: 1, type: wood ? 'workshop' : 'factory', x: 78, y: 17, w: 8, h: 4, rot: 0, z: 4, track: [78, 20, 85, 20] }] };
  const w = new World('long', { map }); layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '110S');
  w.industries.wood = 200; w.passengers.carried = 1000; w.money.cash = 1e6; Object.assign(w.stores.have, { iron: 900, wood: 500 }); for (const k of Object.keys(STOCK.locos)) w.roster.owned.add(k);
  const cls = wood ? 'wood' : 'bulk', d = w.stations.addDepot(5, 20), a = w.stations.add(34, 20, 0, cls), b = w.stations.add(78, 20, 0, cls), tr = w.trains.buy(d.id, loco, wagons); assert.ok(tr.id && a.id && b.id, `${tr.why} ${a.why} ${b.why}`);
  w.orders.set(tr, [{ id: a.id, mode: 'full' }, { id: b.id }]); w.industries.get(0).stock = 160;
  return { w, tr, a, b };
}
const run = (w, n, until = () => false) => { for (let i = 0; i < n; i++) { w.step(); if (until()) return true; } return false; };
const on = (w, tr) => w.gantry.onBoard(tr);

test('what lies in which bay follows from the tonnes', () => {
  const h = STOCK.wagons.bigHopper, t = STOCK.wagons.longTimber;
  assert.deepEqual([0, 10, 20, 30, 40].map(v => bayToFill(h, v)), [0, 0, 1, 1, 1]); assert.deepEqual([1, 20, 21, 40].map(v => bayToEmpty(h, v)), [0, 0, 1, 1]);
  assert.deepEqual([0, 1].map(b => bayFill(h, 25, b)), [1, 0.25]); assert.deepEqual([0, 1, 2, 3].map(j => bundleAt(t, j)), [{ bay: 0, level: 0 }, { bay: 1, level: 0 }, { bay: 0, level: 1 }, { bay: 1, level: 1 }]);
  assert.deepEqual([bayFill(STOCK.wagons.hopper, 5, 0), bayToFill(STOCK.wagons.hopper, 20), bundleAt(STOCK.wagons.timber, 1).level], [0.25, 0, 1]);
  assert.ok(Math.abs(baysOf(h)[0] * 16 - HOPPER_BAY) < 1e-9 && Math.abs(baysOf(t)[0] * 16 - TIMBER_BAY) < 1e-9, 'the model has them where the machinery goes');
});

test('chute and pit: every tonne arrives, one hopper at a time, inside the station, both ways round', () => {
  const { w, tr, a, b } = setup('coalmine', ['bigHopper', 'bigHopper', 'hopper']), flips = new Set(), places = new Set();
  let left = 0, came = 0, had = 0;
  for (let i = 0; i < 26000; i++) {
    w.industries.get(1).stock = 0; w.industries.get(0).stock = 160; w.step(); const now = on(w, tr); if (now > had) left += now - had; else came += had - now; had = now;
    for (const s of [a, b]) { const m = w.bulk.machines.get(s.id); if (!m?.f) continue; assert.ok(m.a > 0.25 && m.a < s.len - 0.25, `${m.a}`); flips.add(`${s.id}${tr.flip}`); places.add(m.bay); const l = w.gantry.loadsOf(tr)[m.wi]; if (m.bay === 1) assert.ok(l.t >= 20 - 1e-6 && l.t <= 40 + 1e-6); }
  }
  assert.ok(came >= 200 && Math.abs(left - came - had) < 1e-6, `${left} ${came} ${had}`); assert.equal(places.size, 2); assert.ok(flips.size >= 2);
});

test('the crane: bundles go down in layers and come off from the top', () => {
  const { w, tr, a } = setup('sawmill', ['longTimber', 'longTimber'], 'goods'), z = new Map();
  assert.ok(run(w, 9000, () => { w.industries.get(0).stock = 160; const k = w.gantry.cranes.get(a.id), m = k?.moves[k.mi]; if (m?.ev?.what === 'put' && m.ev.to === 'wagon') { assert.ok(k.a > 0 && k.a < a.len); z.set(w.gantry.loadsOf(tr)[m.ev.wi].t, k.z); } return on(w, tr) === 80; }), 'full');
  assert.equal(z.get(0), z.get(10)); assert.equal(z.get(20), z.get(30)); assert.ok(z.get(20) > z.get(0));
  const cash = w.money.total.freight; assert.ok(run(w, 9000, () => { w.industries.get(1).stock = 0; return on(w, tr) === 0 && !tr.load; }), 'empty'); assert.ok(w.money.total.freight > cash);
});

test('eight big hoppers: more than twice the station long, all filled and emptied', () => {
  const { w, tr } = setup('coalmine', Array(8).fill('bigHopper'));
  assert.ok(run(w, 9000, () => { w.industries.get(0).stock = 160; return on(w, tr) > 319.9 && !tr.load; }), `full ${on(w, tr)}`); assert.ok(run(w, 9000, () => { w.industries.get(1).stock = 0; return on(w, tr) < 0.01; }), `empty ${on(w, tr)}`);
});

test('a long coach has doors at both ends: as many people get on in half the time', () => {
  const go = k => { const { w } = setup('coalmine', []); const s = w.stations.add(55, 20, 8), d = [...w.stations.depots.keys()][0]; for (const t of [...w.trains.list.values()]) assert.ok(w.trains.sell(t.id)); const tr = w.trains.buy(d, 'tank', [k]); assert.ok(tr.id, tr.why); w.passengers.queue(s.id).n = 30; assert.ok(run(w, 4000, () => w.passengers.boarding.has(tr.id))); const b = w.passengers.boarding.get(tr.id); return { n: b.doors.length, on: b.on }; };
  const short = go('coach'), long = go('longCoach'); assert.deepEqual([short.n, long.n], [1, 2]); assert.ok(long.on >= short.on && short.on > 20);
});

test('saves: a hopper half full; a v31 save in the middle of loading goes on', () => {
  const { w, tr } = setup('coalmine', ['bigHopper']); assert.ok(run(w, 6000, () => on(w, tr) > 25 && w.bulk.machines.get(tr.load)?.f)); const s = JSON.parse(JSON.stringify(w.toSave())), v = World.fromSave(s, w.map); assert.equal(v.hash(), w.hash()); run(w, 300); run(v, 300); assert.equal(v.hash(), w.hash());
  const o = setup('coalmine', ['hopper']); assert.ok(run(o.w, 6000, () => on(o.w, o.tr) > 5)); const old = JSON.parse(JSON.stringify(o.w.toSave())); old.v = 31; for (const [, m] of old.game.wood.bulk) delete m.bay;
  const u = World.fromSave(old, o.w.map); run(u, 400, () => u.gantry.onBoard([...u.trains.list.values()][0]) > 19.99); assert.ok(Math.abs(u.gantry.onBoard([...u.trains.list.values()][0]) - 20) < 1e-6); assert.equal(CARGO.bulk.load, 0.2);
});

test('everything on sale fits on its turntable and has its models', () => {
  for (const k of [...Object.keys(STOCK.locos), ...Object.keys(STOCK.wagons)]) { assert.ok(halfOf(k) <= sizeOf(k).r, `${k} ${halfOf(k)}`); assert.match(turnHtml(k), new RegExp(`data-turn="${k}".*aria-label="[^"]+"`)); for (const p of (STOCK.locos[k] || STOCK.wagons[k]).parts) assert.equal(MODELS[p.model].angles, 32, p.model); }
});
