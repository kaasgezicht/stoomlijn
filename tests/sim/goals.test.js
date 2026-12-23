// Milestones and the upgrades they open (PLAN §56): reached once, paid by the sliders, in the news; the automatic player
// gets the first ones; bought once, undone, kept in a save; what each upgrade does; older saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { layPath } from '../../sim/track/lay.js';
import { GOALS, STATION_CLASSES, STOCK } from '../../sim/data.js';
import { GOAL_LIST } from '../../sim/goals.js';
import { UPGRADES } from '../../sim/rail/upgrades.js';
import { planPieces } from '../../sim/build/pieces.js';
import { heights } from '../../sim/build/heights.js';
import { storeHtml } from '../../ui/store.js';
import { goalsHtml, goalText } from '../../ui/upgrades.js';
import { T } from '../../ui/strings.js';
import { AutoPlayer } from './autoplayer.js';

const flat = (rules = {}, pace = 'normal') => { const map = new TileMap(96, 96); map.heights.fill(8); const w = new World('goals', { map, rules, pace }); return { w, map }; };
const steps = (w, n) => { for (let i = 0; i < n; i++) w.step(); };

test('a milestone is reached once, pays into the books and the stores, and is told', () => {
  const { w } = flat(), cash = w.money.cash, wood = w.stores.have.wood; steps(w, 20); assert.equal(w.goals.done.size, 0);
  w.passengers.carried = 210; steps(w, 40); assert.deepEqual([...w.goals.done], ['first', 'wood']);
  assert.equal(w.money.total.rewards, GOALS.list[0].money); assert.equal(w.money.cash - cash, GOALS.list[0].money); assert.equal(w.stores.have.wood - wood, 40);
  assert.deepEqual(w.news.list.map(e => [e.kind, e.name]), [['goal', 'first'], ['goal', 'wood']]);
  const h = flat({ income: 0 }, 'long').w; h.passengers.carried = 60; steps(h, 10); assert.equal(h.money.total.rewards, Math.round(GOALS.list[0].money * h.money.factor)); assert.ok(h.money.factor < 0.5);
});

test('the list fits the game: the yard stations unlock at the same counts, every upgrade has its milestone and texts', () => {
  const of = o => GOAL_LIST.find(g => g.opens === o); for (const c of ['wood', 'bulk']) assert.equal(of(c).need, STATION_CLASSES[c].unlock);
  for (const k of UPGRADES) { assert.equal(of(k).id, GOALS.upgrades[k].goal); for (const t of ['names', 'info', 'bought', 'opened', 'next']) assert.ok(T.upgrades[t][k], `${t} ${k}`); }
  const { w } = flat(); for (const g of GOAL_LIST) { assert.ok(T.upgrades.titles[g.id]); assert.match(goalText(g.id, w), /^Milestone reached: .+ You get /); assert.match(goalsHtml(w), new RegExp(T.upgrades.titles[g.id])); }
});

test('villages count when a train serves them, not when goods come by; a town opens the junction plans', () => {
  const w = new World('g1', { size: 256 }), [a, b] = w.map.sites.villages; w.villages.gain(b, 50); w.villages.served(1, [a], 5); assert.deepEqual([...w.goals.places], [a.id]);
  b.level = 2; steps(w, 10); assert.ok(!w.goals.has('town'), 'not one it serves'); w.villages.served(1, [b], 1); steps(w, 10); assert.ok(w.goals.has('town') && !w.goals.has('city'));
});

test('an upgrade: locked, too dear, bought once, undone, saved', () => {
  const { w, map } = flat(); w.money.cash = 1e5; w.stores.have.iron = 100; assert.equal(w.builder.upgrades('steel'), 'locked'); w.goals.done.add('steel');
  w.money.cash = 100; assert.equal(w.builder.upgrades('steel'), 'money'); w.money.cash = 1e5; w.stores.have.iron = 5; assert.equal(w.builder.upgrades('steel'), 'iron'); w.stores.have.iron = 100;
  assert.equal(w.builder.upgrades('steel'), null); assert.equal(w.money.cash, 1e5 - GOALS.upgrades.steel.price); assert.equal(w.stores.have.iron, 60); assert.equal(w.builder.upgrades('steel'), 'taken'); assert.ok(map.steel);
  const m2 = new TileMap(96, 96), v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), (m2.heights.fill(8), m2)); assert.ok(v.upgrades.has('steel') && m2.steel); assert.equal(v.hash(), w.hash());
  assert.equal(w.builder.undo(), 'upgrade'); assert.ok(!map.steel && w.money.cash === 1e5 && w.stores.have.iron === 100);
});

/** A canyon 30 tiles wide, 6 levels deep, in a plain. */
function canyon(steel) {
  const map = new TileMap(96, 32); for (let y = 0; y <= 32; y++) for (let x = 0; x <= 96; x++) map.heights[y * map.vw + x] = x > 20 && x < 51 ? 2 : 8;
  const w = new World('canyon', { map }); w.money.cash = 1e6; w.stores.have.iron = 900; if (steel) w.upgrades.give('steel'); return w;
}
test('steel bridges reach where a viaduct ends, by hand and for the planners, and not before they are bought', () => {
  const head = { x: 19, y: 10, side: 2, h: 0, z: 32 }, go = (w, type = null) => planPieces(w.track, head, [['S'], { span: 'bridge', type, grade: '' }]);
  const no = canyon(false), yes = canyon(true); assert.equal(go(no).error || go(no).spans[0]?.why || 'none', 'span-long'); const p = go(yes); assert.equal(p.error || null, null); assert.equal(p.spans[0].span.type, 'steel'); assert.ok(p.spans[0].span.n > 24);
  const r = yes.builder.build(p.pieces, p.spans); assert.ok(!r.why, r.why); assert.ok(yes.upgrades.used('steel'));
  const s = JSON.parse(JSON.stringify(yes.toSave())), m = canyon(false).map; assert.equal([...World.fromSave(s, m).track.spans.values()][0].type, 'steel');
  const moves = Array.from({ length: 60 }, (_, i) => ({ tok: 0, x: 10 + i, y: 20, p: 0, sIn: 2, sOut: 0, h: 0 })), h0 = { x: 10, y: 20, side: 2, h: 0, z: 32 }, plan = w => heights(w.track, moves, h0, 'level');
  const longest = w => Math.max(0, ...plan(w).steps.filter(q => q.span).map(q => q.n)); assert.ok(longest(no) <= 24, `${longest(no)}`); assert.ok(longest(yes) > 24, `one bridge all the way (${longest(yes)})`);
});

test('faster machinery: the same train is loaded sooner', () => {
  const time = fast => {
    const map = new TileMap(128, 48); map.heights.fill(4); const row = (id, type, x, w) => ({ id, type, x, y: 17, w, h: 4, rot: 0, z: 4, track: [x, 20, x + w - 1, 20] });
    map.sites = { villages: [], industries: [row(0, 'coalmine', 22, 8), row(1, 'factory', 76, 10)] };
    const w = new World('works', { map }); layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '90S'); w.industries.wood = 200; w.money.cash = 1e6; w.stores.have.iron = 500; if (fast) w.upgrades.give('machines');
    const d = w.stations.addDepot(5, 20), a = w.stations.add(23, 20, 0, 'bulk'); w.stations.add(78, 20, 0, 'bulk'); const tr = w.trains.buy(d.id, 'tank', ['hopper', 'hopper']); w.industries.get(0).stock = 60;
    for (let i = 0; i < 9000 && tr.load !== a.id; i++) w.step(); let n = 0; while (tr.load && n < 9000) { w.step(); n++; } assert.ok(w.gantry.onBoard(tr) > STOCK.wagons.hopper.capacity * 2 - 0.01); return n;
  };
  const a = time(false), b = time(true); assert.ok(b < a * 0.75 && b > a * 0.55, `${b} against ${a} steps`);
});

test('an older save: what was reached counts without its reward; who could build junctions still can', () => {
  const { w } = flat(); w.passengers.carried = 1500; w.money.cash = 5000; const old = JSON.parse(JSON.stringify(w.toSave())); old.v = 32; delete old.game.goals; delete old.game.upgrades; const { map } = flat();
  const v = World.fromSave(old, map); assert.deepEqual([...v.goals.done], ['first', 'wood']); steps(v, 20); assert.equal(v.money.total.rewards, 0); assert.equal(v.news.list.length, 0); assert.deepEqual(v.upgrades.export(), ['junction']);
});

test('the automatic player reaches the first milestones, and the store shows the rest locked', () => {
  const w = new World('s1', { size: 256 }), a = new AutoPlayer(w); assert.ok(a.expand()); a.play(3000 * 12); assert.ok(w.goals.done.size >= 3, [...w.goals.done].join());
  assert.equal(w.money.total.rewards, GOAL_LIST.filter(g => w.goals.has(g.id)).reduce((s, g) => s + (g.money || 0), 0));
  const h = storeHtml(w, { id: [...w.stations.depots.keys()][0], tab: 'upgrades', loco: 'tank', ed: { loco: 'tank', wagons: [], sel: -1 } }); assert.match(h, /data-act="upgrade:junction"/); assert.match(h, /Grand stations.*grows into a city/s); assert.ok(!/data-act="upgrade:grand"/.test(h));
});
