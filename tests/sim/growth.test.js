// Villages that grow by what trains bring, and the news of it (G2a, PLAN §38).
import test from 'node:test';
import assert from 'node:assert/strict';
import { asOld } from './oldgame.js';
import { World } from '../../sim/world.js';
import { GOALS, VILLAGES as C } from '../../sim/data.js';
import { CITY, villageLevel } from '../../sim/villages.js';
import { KEEP } from '../../sim/news.js';
import { TICKS_PER_DAY, TICKS_PER_MONTH } from '../../sim/clock.js';
import { AutoPlayer } from './autoplayer.js';

const TOWN = 2, world = seed => new World(seed, { size: 256 });
const days = (w, n) => { for (let i = 0; i < n * TICKS_PER_DAY; i++) w.step(); };

test('a village served for most of a year is a town, and pays no more in a year than its train can carry', () => {      // eleven months: by the twelfth one of the two may just be a city
  const w = world('s1'), a = new AutoPlayer(w), worth = () => w.money.cash - w.money.loan; assert.ok(a.expand()); const cash = [worth()]; a.play(11 * TICKS_PER_MONTH); const ids = a.lines[0].villages;
  for (const v of w.map.sites.villages) assert.equal(villageLevel(v), ids.includes(v.id) ? TOWN : 0, `${v.name}: ${w.villages.points.get(v.id)} points`);
  const news = w.news.list; assert.deepEqual(news.filter(e => e.kind === 'goal').map(e => e.name).slice(0, 2), ['first', 'wood']); assert.ok(w.goals.has('town')); assert.deepEqual(news.map(e => e.kind).filter(k => k !== 'goal').sort(), ['first', 'first', 'grew', 'grew', 'grew', 'grew']);
  for (const e of news) assert.ok(e.at.every(Number.isInteger) && e.tick > 0);
  // it goes on the same from a save
  const s = JSON.parse(JSON.stringify(w.toSave())), o = World.fromSave(s); assert.equal(o.hash(), w.hash()); assert.deepEqual(o.news.export(), w.news.export());
  days(w, 3); days(o, 3); assert.equal(o.hash(), w.hash());
  a.play(TICKS_PER_MONTH - 3 * TICKS_PER_DAY); cash.push(worth()); assert.ok(cash[1] - cash[0] - GOALS.list[1].money < 55000, `${cash}`);      // 51,800 and a milestone; it was 37,000 while the train took a works wagon along and paid for its own mending
});

test('passengers give points by the rating, shared by the villages of a station', () => {
  const w = world('g1'), [a, b] = w.map.sites.villages; w.ratings.factor = () => 1.2;
  w.villages.served(7, [a, b], 100); assert.equal(w.villages.points.get(a.id), 60); assert.equal(w.villages.points.get(b.id), 60);
  w.villages.served(7, [a], 0); assert.equal(w.villages.points.get(a.id), 60); assert.equal(w.news.list.length, 2, 'the first train is told once');
  assert.ok(Math.abs(w.villages.progress(a) - 60 / C.grow[1]) < 1e-9);
});

test('one level at a time, once a day, up to a city; demand grows more slowly than the homes', () => {
  const w = world('g1'), v = w.map.sites.villages[0]; w.villages.gain(v, 1e6); let homes = v.built, travel = homes * C.travel[0];
  for (let l = 1; l <= CITY; l++) {
    days(w, 1); assert.equal(villageLevel(v), l); const t = v.built * C.travel[l];
    assert.ok(t > travel && t / travel < v.built / homes); homes = v.built; travel = t;
  }
  days(w, 2); assert.equal(villageLevel(v), CITY); assert.equal(w.villages.progress(v), 1);
  assert.deepEqual(w.news.list.map(e => [e.kind, e.level]), [['grew', 1], ['grew', 2], ['grew', 3]]);
});

test('goods brought to a works help the nearest village, a mine does not', () => {
  for (const type of ['workshop', 'factory']) {
    const w = world('g1'), i = w.map.sites.industries.find(q => q.type === type); assert.ok(i, type); const ind = w.industries.get(i.id);
    const dist = v => Math.hypot(v.cx - i.x - i.w / 2, v.cy - i.y - i.h / 2), near = [...w.map.sites.villages].sort((p, q) => dist(p) - dist(q))[0];
    if (type === 'workshop') w.industries.put(ind); else w.industries.drop(ind, 'iron', 10);
    const pts = [...w.villages.points]; assert.deepEqual(pts, dist(near) < C.goodsReach ? [[near.id, 10 * C.goods]] : []);
  }
});

test('taking houses down sets a village back, undo gives it back; never below nothing', () => {
  const w = world('g1'), v = w.map.sites.villages[0]; w.villages.grow(v, 1); w.villages.gain(v, 400);
  const two = w.villages.houses(v).filter(o => !C.kinds[o.kind].keep).slice(0, 2), back = w.villages.raze(two);
  assert.equal(w.villages.points.get(v.id), 400 - 2 * C.setback * C.grow[2]); w.villages.restore(back); assert.equal(w.villages.points.get(v.id), 400);
  w.villages.points.set(v.id, 10); const b2 = w.villages.raze(w.villages.houses(v).filter(o => !C.kinds[o.kind].keep).slice(0, 1));
  assert.equal(w.villages.points.get(v.id), 0); w.villages.restore(b2); assert.equal(w.villages.points.get(v.id), 10); assert.equal(villageLevel(v), 1, 'it never shrinks a level');
});

test('the newest news stays; damaged growth or news is refused; a v23 save starts at nothing', () => {
  const w = world('g1'); for (let i = 0; i < KEEP + 5; i++) w.news.add('first', `v${i}`, [1, 2]);
  assert.equal(w.news.list.length, KEEP); assert.equal(w.news.list[0].n, 6); assert.equal(w.news.count, KEEP + 5);
  const s = JSON.stringify(w.toSave()), bad = f => { const o = JSON.parse(s); f(o.game); assert.throws(() => World.fromSave(o), /damaged/); };
  bad(g => { g.news[0][2] = 'war'; }); bad(g => { g.villages.points = [[0, -5]]; }); bad(g => { delete g.news; });
  assert.equal(World.fromSave(JSON.parse(s)).news.count, KEEP + 5);
  const old = JSON.parse(JSON.stringify(world('g2').toSave())); old.v = 23; old.game.villages = old.game.villages.list; delete old.game.news;
  assert.equal(World.fromSave(old).hash(), asOld(world('g2')).hash());
});
