// The wood workshop at work (H3, PLAN §43): the pit's trips follow the yard's stock, and a whole run of the automatic player:
// passengers unlock wood, a sawmill → workshop line pays, the village by the workshop grows on goods alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { MONEY } from '../../sim/data.js';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../../sim/clock.js';
import { KINDS } from '../../sim/money.js';
import { villageLevel } from '../../sim/villages.js';
import { woodSprites } from '../../render/gantry.js';
import { shiftOf, tripOf } from '../../render/woodwork.js';
import { TRIP } from '../../models/wood/mill.js';
import { PIT, pitPose } from '../../models/wood/pit.js';
import { AutoPlayer } from './autoplayer.js';

function yard() {
  const map = new TileMap(64, 48); map.heights.fill(4); map.sites = { villages: [], industries: [{ id: 1, type: 'workshop', x: 20, y: 18, w: 6, h: 3, rot: 0, z: 4, track: [20, 20, 25, 20] }] };
  const w = new World('pit', { map }); return { w, ind: w.industries.get(1) };
}
const drawn = (w, near) => { const n = { people: 0 }; woodSprites(w, 0, name => { if (/^pit\.(top|low)$/.test(name)) n.people++; else n[name] = (n[name] || 0) + 1; }, () => {}, () => [], near); return n; };
const until = (w, f) => { while (!f()) w.step(); };

test('the pit: a trunk goes up on the trestles, is sawn from end to end, and its boards go to the stack, without jumps', () => {
  let was = null, cut = 0;
  for (let i = 1; i < 500; i++) {
    const q = pitPose(i / 500), on = q.log || q.boards; assert.ok(on && !(q.log && q.boards)); if (was) assert.ok(Math.hypot(on[0] - was[0], on[1] - was[1]) < 1.5, `at ${i}`); was = on;
    if (q.cut) { cut++; assert.ok(q.saw && Math.abs(q.saw[0]) < PIT.half); }
  }
  assert.ok(cut > 300); assert.ok(Math.hypot(was[0] - PIT.stack.x, was[1] - PIT.stack.y) < 0.5); assert.deepEqual(pitPose(0), { log: null, boards: null, saw: null, cut: false });
});

test('it stands still without logs, saws with some, twice as fast with a yard half full; the boards of the day pile up', () => {
  const { w, ind } = yard(); w.step(); assert.equal(w.industries.busy(ind), 0); assert.equal(tripOf(w, ind), 0); assert.deepEqual(drawn(w), { people: 0 });
  ind.stock = 20; assert.equal(w.industries.busy(ind), 1); assert.equal(tripOf(w, ind), 0, 'from the next trip on'); until(w, () => w.tick % TICKS_PER_DAY === 0);
  ind.stock = 20; w.step(); assert.equal(shiftOf(w, ind).run, 1); assert.ok(Math.abs(tripOf(w, ind) - 1 / TRIP) < 1e-9);
  until(w, () => w.tick % TRIP === 50); assert.equal(drawn(w).people, 2, 'two sawyers'); assert.equal(drawn(w)['pit.trunk'], 1); assert.equal(drawn(w, () => false)['pit.trunk'], undefined, 'not when far away');
  ind.stock = 30; assert.equal(w.industries.busy(ind), 2); until(w, () => w.tick % TRIP === 75); assert.equal(shiftOf(w, ind).run, 1, 'this one at its pace');
  until(w, () => w.tick % TRIP === 25); assert.equal(shiftOf(w, ind).run, 2); assert.ok(Math.abs(tripOf(w, ind) - 0.5) < 1e-9); assert.equal(drawn(w)['pit.boards'], 1);
  until(w, () => w.tick % TRIP === 75); assert.equal(drawn(w)['pit.boards'], 2); until(w, () => w.tick % TRIP === 25); assert.equal(drawn(w)['pit.boards'], 3);
  ind.stock = 0; until(w, () => w.tick % TICKS_PER_DAY === 10); assert.deepEqual(drawn(w), { people: 0 }, 'a new day without logs');
});

test('from the first passengers to a wood line that pays and a village that grows on its goods', () => {
  const w = new World('d1', { size: 256, open: false }), a = new AutoPlayer(w); assert.ok(a.expand());
  assert.equal(a.wood(), null, 'wood is locked at first');
  let l = null, before = 0; const net = [], months = 36, books = () => KINDS.reduce((s, k) => s + w.money.total[k], 0);
  for (let m = 0; m < months; m++) {
    a.play(TICKS_PER_MONTH); if (m % 12 === 11) net.push(w.money.cash - w.money.loan);
    if (!l && w.stages.has('wood') && w.money.cash > 30000) { before = w.money.cash - w.money.loan; l = a.wood(); assert.ok(l, 'a wood line'); }
  }
  assert.equal(w.money.cash, MONEY.start + w.money.loan + books()); const near = w.map.sites.villages.filter(v => !a.lines[0].villages.includes(v.id)).map(v => ({ v, n: w.villages.points.get(v.id) || 0 })).sort((p, q) => q.n - p.n)[0];
  assert.ok(w.industries.wood > 1200, `${w.industries.wood} t`); assert.ok(Math.abs(near.n - w.industries.wood * 0.2) < 1e-6, 'goods alone'); assert.equal(villageLevel(near.v), 1, `${near.v.name}: ${near.n} points`);
  const [got, spent] = w.books.year(w.books.trains, l.train); assert.ok(got > spent * 1.5, `the train earns: ${got} against ${spent}`); assert.ok(net[2] - net[1] > 40000, `a year with it: ${net}`); assert.ok(net[2] > before, 'paid back');
});
