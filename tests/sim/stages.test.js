// One thing after another (S4, PLAN §118.3): what opens a stage, both ways in; never two at once; works that are not on the map are passed over; what is not open can't be
// built or bought; what is open stays so in a save; an old game keeps all it could use. And the supplies (§118.4): what is left of the start can't be sold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { STAGES, STOCK, STORES } from '../../sim/data.js';
import { SAVE_VERSION } from '../../sim/save.js';
import { layPath } from '../../sim/track/lay.js';

const row = (id, type, x) => ({ id, type, x, y: 17, w: 8, h: 4, rot: 0, z: 4, track: [x, 20, x + 7, 20] }), ALL = ['sawmill', 'workshop', 'ironmine', 'factory', 'coalmine'];
function site(types = ALL, o = {}) {
  const map = new TileMap(128, 48); map.heights.fill(4); map.sites = { villages: [], industries: types.map((t, i) => row(i, t, 10 + i * 20)) };
  const w = new World('stages', { map, open: false, ...o }); layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '110S'); w.money.cash = 1e6; return { w, map };
}
const steps = (w, n) => { for (let i = 0; i < n; i++) w.step(); }, open = w => STAGES.list.map(s => s.id).filter(id => w.stages.has(id));
const trains = (w, n) => { for (let i = 0; i < n; i++) w.trains.list.set(1000 + i, { id: 1000 + i, loco: 'tank', wagons: [], path: [], job: new Map() }); };
const met = (w, id) => ({ signals: () => { w.passengers.carried = Math.max(w.passengers.carried, 50); }, wood: () => { w.passengers.carried = Math.max(w.passengers.carried, 1000); }, iron: () => { w.industries.wood = 100; }, coal: () => { w.goals.brought(100, 'iron'); } })[id]();
const GAP = STAGES.gap;

test('at the start only passengers; signals open with the first 50 of them', () => {
  const { w } = site(); steps(w, 20); assert.deepEqual(open(w), []); for (const t of ['pieces', 'route', 'station', 'halt', 'depot']) assert.ok(w.stages.tool(t), t); for (const t of ['signals', 'wood', 'bulk', 'coalStage']) assert.ok(!w.stages.tool(t), t);
  w.passengers.carried = 49; steps(w, 10); assert.deepEqual(open(w), []); w.passengers.carried = 50; steps(w, 10); assert.deepEqual(open(w), ['signals']); assert.ok(w.stages.tool('signals'));
  assert.deepEqual(w.news.list.filter(e => e.kind === 'stage').map(e => e.name), ['signals']);
});

test('each stage has two ways in, one from the stage before and one for who only carries passengers', () => {
  const upTo = id => { const { w } = site(); for (const s of STAGES.list) { if (s.id === id) return w; met(w, s.id); steps(w, GAP + 10); assert.ok(w.stages.has(s.id), s.id); } };
  let w = upTo('wood'); w.trains.list.clear(); for (const v of [1, 2, 3]) w.goals.places.add(v); steps(w, 10); assert.ok(!w.stages.has('wood'), 'villages, but no two trains');
  // two trains of its own (a repair engine doesn't count): only looked at, not run
  const look = w => { w.tick += 10; w.stages.step(w); }; w = upTo('wood'); for (const v of [1, 2, 3]) w.goals.places.add(v); trains(w, 1); w.trains.list.set(9, { id: 9, loco: 'crane', wagons: [] }); look(w); assert.ok(!w.stages.has('wood')); trains(w, 2); look(w); assert.ok(w.stages.has('wood'));
  w = upTo('wood'); w.passengers.carried = 999; steps(w, 10); assert.ok(!w.stages.has('wood')); w.passengers.carried = 1000; steps(w, 10); assert.ok(w.stages.has('wood'));
  w = upTo('iron'); w.industries.wood = 99; steps(w, 10); assert.ok(!w.stages.has('iron')); w.industries.wood = 100; steps(w, 10); assert.ok(w.stages.has('iron') && !w.stages.has('coal'));
  w = upTo('iron'); w.passengers.carried = 4000; steps(w, 10); assert.ok(w.stages.has('iron'));
  w = upTo('coal'); w.goals.brought(500, 'coal'); w.goals.brought(99, 'iron'); steps(w, 10); assert.ok(!w.stages.has('coal'), 'ore counts, not coal'); w.goals.brought(1, 'iron'); steps(w, 10); assert.ok(w.stages.has('coal'));
  w = upTo('coal'); w.passengers.carried = 10000; steps(w, 10); assert.ok(w.stages.has('coal'));
});

test('never two at once: a stage waits until the last one has been open for five minutes', () => {
  const { w } = site(); w.passengers.carried = 20000; w.industries.wood = 500; steps(w, 10); assert.deepEqual(open(w), ['signals']);
  steps(w, GAP - 10); assert.deepEqual(open(w), ['signals']); steps(w, 10); assert.deepEqual(open(w), ['signals', 'wood']); steps(w, GAP); assert.deepEqual(open(w), ['signals', 'wood', 'iron']); steps(w, GAP); assert.equal(open(w).length, 4); assert.equal(GAP, 3000);
});

test('works that are not on the map, or are of no use without another, are passed over and hold nothing up', () => {
  const no = (types, id) => { const { w } = site(types); return !w.stages.possible(STAGES.list.find(s => s.id === id)); };
  assert.ok(no([], 'wood') && no(['sawmill'], 'wood') && no(['workshop'], 'wood') && no(['ironmine', 'coalmine'], 'iron') && no(['ironmine', 'coalmine'], 'coal') && no(['factory', 'coalmine'], 'iron')); assert.ok(!no(['factory', 'coalmine'], 'coal'));
  const { w } = site(['ironmine', 'factory']); w.passengers.carried = 50; steps(w, 10); assert.equal(w.stages.next().stage.id, 'iron', 'wood is not awaited'); w.passengers.carried = 4000; steps(w, 2 * GAP + 20); assert.ok(w.stages.has('iron'));
  assert.ok(w.stages.sells('longTimber'), 'who has no sawmill still gets the timber wagon, by passengers'); assert.ok(!w.stages.tool('wood'), 'but no tool for works that are not there'); assert.ok(w.stages.tool('bulk')); assert.equal(w.stages.next(), null);
  const none = site([]).w; none.passengers.carried = 10000; steps(none, 5 * GAP); assert.ok(STAGES.list.every(s => none.stages.has(s.id))); assert.ok(!none.stages.tool('wood') && !none.stages.tool('bulk') && none.stages.tool('coalStage'));
});

test('what is not open can\'t be built, and iron comes before coal at one kind of station', () => {
  const { w } = site(), why = (x, cls) => w.stations.plan({ x, y: 20, len: 0, cls }).why; assert.equal(why(12, 'wood'), 'woodLocked'); assert.equal(why(52, 'bulk'), 'ironLocked'); assert.equal(why(72, 'bulk'), 'ironLocked'); assert.equal(why(92, 'bulk'), 'coalLocked');
  const line = () => w.lineside.plan('coal', 40, 20).why, lineWas = line(); assert.equal(lineWas, 'coalLocked');
  met(w, 'signals'); steps(w, GAP); met(w, 'wood'); steps(w, 10); assert.ok(!why(12, 'wood')); assert.equal(why(52, 'bulk'), 'ironLocked'); steps(w, GAP); met(w, 'iron'); steps(w, 10);
  assert.ok(!why(52, 'bulk') && !why(72, 'bulk')); assert.equal(why(92, 'bulk'), 'coalLocked'); assert.equal(w.stages.bulk(), 'iron'); steps(w, GAP); met(w, 'coal'); steps(w, 10); assert.ok(!why(92, 'bulk')); assert.equal(w.stages.bulk(), 'both'); assert.notEqual(line(), 'coalLocked');
});

test('engines, their plans and wagons come with their stage; every kind has its place', () => {
  const { w } = site(), d = w.stations.addDepot(5, 20), buy = (l, c = []) => w.trains.buy(d.id, l, c).why; w.stores.have.iron = 5000;
  for (const k of Object.keys(STAGES.wares)) assert.ok(STOCK.locos[k] || STOCK.wagons[k], k); for (const k of [...Object.keys(STOCK.locos).filter(k => k !== 'crane'), 'coach']) assert.ok(w.stages.sells(k), `${k} from the start (PLAN §130.2)`);
  assert.equal(buy('tank', ['longTimber']), 'locked'); assert.equal(buy('crane'), 'locked'); assert.equal(buy('mallard'), 'plans', 'only its plans to buy'); w.money.cash = 1e6; assert.equal(w.roster.buy('mallard'), null);
  for (const s of STAGES.list) { met(w, s.id); steps(w, GAP + 10); } for (const k of [...Object.keys(STOCK.locos), ...Object.keys(STOCK.wagons)]) assert.ok(w.stages.sells(k), k);
});

test('the repair engine comes as soon as any track is half worn, whatever the stage, and stays', () => {
  const { w } = site(); assert.ok(!w.stages.sells('crane')); w.wear.set(w.claims.key({ x: 40, y: 20, p: 0 }), 6000 * 0.49); steps(w, 10); assert.ok(!w.stages.sells('crane')); w.wear.set(w.claims.key({ x: 40, y: 20, p: 0 }), 6000 * 0.51); steps(w, 10); assert.ok(w.stages.sells('crane'));
  w.wear.set(w.claims.key({ x: 40, y: 20, p: 0 }), 0); steps(w, 10); assert.ok(w.stages.sells('crane')); assert.ok(!w.stages.has('iron'));
});

test('everything open: a switch for a new game; and the testing switch, for as long as it is on', () => {
  const a = site(ALL, { open: true }).w; assert.equal(open(a).length, STAGES.list.length); assert.ok(a.stages.tool('bulk') && a.stages.sells('bigHopper')); assert.equal(a.stages.next(), null); a.passengers.carried = 5000; steps(a, 20); assert.equal(a.news.list.filter(e => e.kind === 'stage').length, 0, 'nothing to tell');
  const { w } = site(); w.real = { cash: 1, have: { ...w.stores.have } }; assert.ok(w.stages.has('coal') && w.stages.sells('bigHopper')); w.real = null; assert.ok(!w.stages.has('coal'));
});

test('saved: the stages, when the last one opened, the ore; the next one opens at the same step', () => {
  const { w, map } = site(); met(w, 'signals'); steps(w, 100); w.goals.brought(40, 'iron'); met(w, 'wood'); const v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), site().map); assert.equal(v.hash(), w.hash());
  steps(w, GAP + 20); steps(v, GAP + 20); assert.deepEqual(open(v), ['signals', 'wood']); assert.deepEqual(v.stages.export(), w.stages.export()); assert.equal(v.stages.ore, 40); assert.ok(map);
  const s = JSON.parse(JSON.stringify(w.toSave())); s.game.stages.open = [['nonsense', 3]]; assert.throws(() => World.fromSave(s, site().map), /stages/);
});

const old = v => JSON.parse(gunzipSync(readFileSync(new URL(`saves/v${v}.json.gz`, import.meta.url))));
test('an old game keeps all it could use: signals, all engines and wagons, the stations it had reached, iron with coal', () => {
  for (let v = 2; v < 41; v++) { const w = World.fromSave(old(v)); assert.ok(w.stages.has('signals') && w.stages.sells('mallard') && w.stages.sells('longTimber') && w.stages.sells('crane') && w.stages.tool('coalStage'), `v${v}`); assert.equal(w.stages.has('iron'), w.stages.has('coal'), `v${v}`); const cls = [...w.stations.list.values()].map(s => s.cls); if (cls.includes('wood')) assert.ok(w.stages.has('wood')); if (cls.includes('bulk')) assert.ok(w.stages.has('coal')); assert.equal(w.stores.free('iron'), Math.max(0, w.stores.have.iron), 'all of it can be sold as before'); }
  const s = old(40), with_ = (carried, wood) => { const t = structuredClone(s); t.game.pax.carried = carried; t.game.wood.delivered = wood; t.game.rail.stations.stations = []; t.game.rail.trains.trains = []; t.game.pax.waiting = []; t.game.pax.riders = []; t.game.pax.ratings = []; t.game.pax.boarding = []; t.game.wood.gantry = { cranes: [], loads: [] }; t.game.wood.bulk = []; return open(World.fromSave(t)); };
  assert.deepEqual(with_(199, 0), ['signals']); assert.deepEqual(with_(200, 199), ['signals', 'wood']); assert.deepEqual(with_(200, 200), ['signals', 'wood', 'iron', 'coal']); assert.ok(SAVE_VERSION >= 41);
});

test('the supplies: what is left of the start can\'t be sold, what is brought or bought can', () => {
  const { w } = site(), S = w.stores; assert.deepEqual(S.have, STORES.start); assert.equal(S.free('iron'), 0); assert.equal(S.sell('iron', 10), 'kept'); assert.equal(S.buy('iron', 10), null); assert.equal(S.free('iron'), 10); assert.equal(S.sell('iron', 10), null); assert.equal(S.sell('iron', 10), 'kept');
  S.take({ iron: 300 }); assert.equal(S.free('iron'), 0); S.deliver('iron', 100); assert.equal(S.free('iron'), 50); S.take({ iron: 300 }, -1); assert.equal(S.free('iron'), 50, 'undone: the start is whole again'); S.take({ iron: STORES.start.iron + 20 }); assert.equal(S.free('iron'), 30, 'the start is used up first');
  S.fuel(5); assert.equal(S.free('coal'), 0); const v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), site().map); assert.equal(v.stores.free('iron'), 30); assert.equal(v.stores.sell('coal', 10), 'kept');
});

test('a word when one runs low: once for each, at a quarter of the start, before it is gone', () => {
  const { w } = site(), S = w.stores; steps(w, 10); assert.deepEqual([...S.warned], []); S.have.iron = STORES.start.iron / 4 + 1; steps(w, 10); assert.equal(S.warned.size, 0); S.have.iron -= 2; steps(w, 10); assert.deepEqual([...S.warned], ['iron']); S.have.iron = 5000; steps(w, 10); S.have.iron = 5; steps(w, 10); assert.deepEqual([...S.warned], ['iron']);
  const v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), site().map); assert.deepEqual([...v.stores.warned], ['iron']);
});
