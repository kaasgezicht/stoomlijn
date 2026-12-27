// Each new thing introduced (S5, PLAN §118.3): the card of a stage (sim/intro.js) follows what the player does, in any order; one at a time, never beside the guided start or
// the second train's lesson; the messages one at a time too (ui/teller.js); in whole games; saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { STAGES } from '../../sim/data.js';
import { INTRO_STEPS, REST, LAST } from '../../sim/intro.js';
import { layPath } from '../../sim/track/lay.js';
import { Once, Teller } from '../../ui/teller.js';
import { introNow } from '../../ui/intro.js';
import { T } from '../../ui/strings.js';
import { AutoPlayer } from './autoplayer.js';

const row = (id, type, x) => ({ id, type, name: `${type} ${id}`, x, y: 17, w: 8, h: 4, rot: 0, z: 4, track: [x, 20, x + 7, 20] });
function site(list = [['sawmill', 10], ['workshop', 30], ['ironmine', 50], ['factory', 70], ['coalmine', 90]]) {
  const map = new TileMap(128, 48); map.heights.fill(4); map.sites = { villages: [], industries: list.map(([t, x], i) => row(i, t, x)) };
  const w = new World('intro', { map, open: false }); layPath(w.track, { x: 5, y: 20, side: 2, h: 0, z: 16 }, '110S'); w.money.cash = 1e6; w.stores.have.iron = 5000; w.stores.have.wood = 5000; return w;
}
const steps = (w, n) => { for (let i = 0; i < n; i++) w.step(); };
const open = (w, id) => { for (const s of STAGES.list) { if (!w.stages.at.has(s.id)) { w.stages.at.set(s.id, w.tick); if (s.id === id) w.intro.opened(id, true); } if (s.id === id) break; } };
const CASES = { wood: ['wood', 'sawmill', 'workshop', 'longTimber', w => { w.industries.wood += 10; }], iron: ['bulk', 'ironmine', 'factory', 'bigHopper', w => w.goals.brought(10, 'iron')], coal: ['bulk', 'coalmine', 'factory', 'bigHopper', w => w.goals.brought(10, 'coal')] };
const put = (w, type, cls) => { const i = w.map.sites.industries.find(q => q.type === type), s = w.stations.add(i.x + 2, 20, 0, cls); assert.ok(s.id, `${type}: ${s.why}`); return s; };

for (const [id, [cls, mine, works, car, bring]] of Object.entries(CASES)) {
  test(`${id}: a station at each end, a train, and the first load; then it goes by itself`, () => {
    const w = site(); open(w, id); steps(w, 20); assert.equal(w.intro.on, id); let s = w.intro.state(); assert.equal(s.step, 'from'); assert.equal(s.at.type, mine); assert.equal(s.to.type, works);
    put(w, mine, cls); s = w.intro.state(); assert.equal(s.step, 'to'); assert.equal(s.at.type, works); put(w, works, cls); assert.equal(w.intro.state().step, 'train'); assert.equal(w.intro.state().bought, false);
    const d = w.stations.addDepot(5, 20), t = w.trains.buy(d.id, 'tank', [car]); assert.ok(t.id, t.why); assert.equal(w.intro.state().bought, false, 'it stops nowhere yet'); w.orders.set(t, [...w.stations.list.keys()].map(id => ({ id }))); assert.equal(w.intro.state().bought, true); w.trains.list.delete(t.id);
    bring(w); assert.equal(w.intro.state().step, 'end'); steps(w, LAST + 20); assert.equal(w.intro.on, null); assert.deepEqual(w.intro.told, [id]);
  });
  test(`${id}: in any other order`, () => {
    let w = site(); open(w, id); steps(w, 20); put(w, works, cls); assert.equal(w.intro.state().step, 'from', 'the other end first'); put(w, mine, cls); assert.equal(w.intro.state().step, 'train');
    for (const x of w.stations.list.keys()) w.stations.remove(x); assert.equal(w.intro.state().step, 'from', 'taken away again: a step back'); bring(w); assert.equal(w.intro.state().step, 'end', 'however it got there');
    w = site(); open(w, id); bring(w); steps(w, 50); assert.equal(w.intro.on, null, 'done before the card came: no card'); assert.deepEqual(w.intro.told, [id]);
    w = site(); open(w, id); steps(w, 20); w.intro.skip(); assert.equal(w.intro.on, null); steps(w, 2000); assert.equal(w.intro.on, null, 'put away for good');
  });
}

test('one card at a time: not beside the guided start or the lesson, the next one after a rest; their last page makes room', () => {
  const w = site(); w.guide.on = true; open(w, 'wood'); steps(w, 100); assert.equal(w.intro.on, null, 'the guided start goes first'); w.guide.stop(); steps(w, 20); assert.equal(w.intro.on, 'wood');
  open(w, 'iron'); steps(w, 100); assert.equal(w.intro.on, 'wood', 'the first one stays until it is done'); w.lesson.on = true; assert.equal(w.intro.shows, false, 'the lesson takes over: two trains in each other\'s way can\'t wait'); w.lesson.stop(); assert.equal(w.intro.shows, true);
  w.intro.skip(); steps(w, 50); assert.equal(w.intro.on, null); steps(w, REST); assert.equal(w.intro.on, 'iron');
  const v = site(); v.lesson.on = true; v.lesson.state = () => ({ step: 'end', signals: [] }); open(v, 'wood'); steps(v, 20); assert.equal(v.intro.on, 'wood'); assert.ok(v.lesson.over);
});

test('it points at works that suit: near the railway, with the other one not far; at the player\'s own once there is a station', () => {
  const w = site([['sawmill', 100], ['workshop', 80], ['sawmill', 12], ['workshop', 30]]); w.stations.add(20, 20, 2, 'station'); open(w, 'wood'); steps(w, 20); assert.equal(w.intro.state().at.id, 2); assert.equal(w.intro.state().to.id, 3);
  w.stations.add(102, 20, 0, 'wood'); assert.equal(w.intro.state().at.id, 1, 'the workshop near the sawmill it chose');
});

test('the button of a new tool shines until it is used; signals have no card, their lesson comes with the second train', () => {
  const w = site(); open(w, 'signals'); assert.deepEqual([...w.intro.fresh], ['signals']); steps(w, 100); assert.equal(w.intro.on, null); w.intro.use('signals'); assert.equal(w.intro.fresh.size, 0);
  open(w, 'iron'); assert.deepEqual([...w.intro.fresh], ['bulk']); w.intro.use('bulk'); open(w, 'coal'); assert.deepEqual([...w.intro.fresh], ['bulk'], 'again: it can do more now');
  const v = site([['sawmill', 10], ['workshop', 30]]); v.stages.at.set('signals', 0); v.passengers.carried = 4000; steps(v, 2 * STAGES.gap + 50); assert.ok(v.stages.has('iron')); assert.ok(!v.intro.fresh.has('bulk') && !v.intro.queue.some(q => q[0] === 'iron'), 'no works, no card');
});

test('saved: the card, what waits, what shines; a damaged one is refused; an older game begins with none', () => {
  const w = site(); open(w, 'wood'); steps(w, 20); open(w, 'iron'); const s = JSON.parse(JSON.stringify(w.toSave())), v = World.fromSave(s, site().map); assert.deepEqual(v.intro.export(), w.intro.export()); assert.equal(v.intro.on, 'wood'); assert.equal(v.hash(), w.hash());
  const bad = structuredClone(s); bad.game.intro.on = 'gold'; assert.throws(() => World.fromSave(bad, site().map), /damaged/);
  const old = structuredClone(s); old.v = 41; delete old.game.intro; const o = World.fromSave(old, site().map); steps(o, 100); assert.equal(o.intro.on, null); assert.equal(o.intro.fresh.size, 0);
});

test('few words: no line of a card or message is long, and every step has its words', () => {
  for (const id of Object.keys(CASES)) { const c = T.intro[id]; for (const k of ['title', 'from', 'to', 'train', 'run', 'end', 'done']) assert.ok(c[k] && c[k].length <= 66, `${id} ${k}: ${c[k]?.length}`); }
  for (const t of [...Object.values(T.growth.opened), ...['wood', 'iron'].map(T.good.low), ...T.coal.calls.map(f => f(5)), T.coal.early(5)]) assert.ok(t.length <= 76, `${t.length}: ${t}`);
});

test('messages come one at a time, a new stage first; each keeps its time; what is not news any more is left out, trouble never is', () => {
  const shown = [], t = new Teller(m => shown.push(m.text)); t.tell({ kind: 'news', text: 'a' }, 0); t.tell({ kind: 'low', text: 'iron', ms: 9000 }, 0); t.tell({ kind: 'stage', text: 'wood', ms: 9000 }, 0);
  t.tick(0); assert.deepEqual(shown, ['wood']); assert.ok(t.busy); t.tick(8900); assert.equal(shown.length, 1); t.tick(9100); assert.deepEqual(shown, ['wood', 'iron']); t.closed(); assert.ok(!t.busy); t.tick(9200); assert.equal(shown.at(-1), 'a'); assert.ok(!t.busy, 'plain news is no such message');
  t.tell({ kind: 'news', text: 'old' }, 9300); t.tell({ kind: 'trouble', text: 'stuck' }, 9300); t.tell({ kind: 'low', text: 'coal', ms: 9000 }, 9300); for (let n = 9300; n < 60000; n += 100) t.tick(n); assert.deepEqual(shown.slice(3), ['coal', 'stuck', 'old']); assert.ok(shown.includes('stuck') && shown.includes('coal'));
  t.tell({ kind: 'news', text: 'x' }, 60000); t.clear(); t.tick(70000); assert.ok(!shown.includes('x'));
});

/** A whole game as the page shows it: ten steps a second, a look at each. done: does the player do what the card says? Returns what was shown. */
function whole(seed, act) {
  const w = new World(seed, { size: 256, open: false }), a = new AutoPlayer(w, { lines: 3, grow: true }), cards = [], told = []; let now = 0, last = null; assert.ok(a.expand()); w.guide.start(); w.guide.looking = false;
  const t = new Teller(m => told.push([now, m])), once_ = new Once(); let seen = 0; once_.look(w); let wood = null, works = 0;
  for (let m = 0; m < 20; m++) {
    for (let k = 0; k < 3000; k += 10) {
      a.play(10); now += 1000; if (w.tick > 2000) w.guide.stop();
      for (const m of once_.look(w)) t.tell(m, now); for (const e of w.news.list) if (e.n > seen) { seen = e.n; if (e.kind !== 'stage') t.tell({ kind: 'news', text: e.kind }, now); }
      t.tick(now); const on = [w.guide.on && 'guide', w.lesson.on && 'lesson', w.intro.shows && w.intro.on].filter(Boolean); assert.ok(on.length <= 1, `${seed}, step ${w.tick}: ${on}`);
      if (w.intro.shows) { const c = introNow(w, { state: { tool: null } }); assert.ok(c && c.text, `${w.intro.on}`); }
      if (on[0] && on[0] !== last) cards.push([on[0], w.tick]); last = on[0] || null;
    }
    if (w.lesson.on) w.lesson.stop();
    if (act) { if (!wood && w.stages.has('wood') && w.money.cash > 30000) wood = a.wood(); else if (wood && works < 2 && w.stages.has('iron') && w.money.cash > 60000 && a.works()) works++; }
    else if (w.intro.on && w.tick % 6000 === 0) w.intro.skip();
  }
  const once = told.filter(([, m]) => m.kind !== 'news'); for (let i = 1; i < once.length; i++) assert.ok(once[i][0] - once[i - 1][0] >= 9000, `two messages within ${once[i][0] - once[i - 1][0]} ms`);
  return { w, cards, told: once.map(([, m]) => `${m.kind} ${m.id}`) };
}
for (const [seed, act] of [['d1', true], ['s1', true], ['b2', false]]) test(`a whole game (${seed}, ${act ? 'the player builds each trade' : 'the player puts them away'}): never two at once, each stage told once, every card ends`, () => {
  const { w, cards, told } = whole(seed, act), stages = STAGES.list.map(s => s.id).filter(id => w.stages.has(id)); for (const id of stages) assert.equal(told.filter(k => k === `stage ${id}`).length, 1, `${id}: ${told}`);
  assert.ok(stages.length >= 3, `${stages}`); assert.ok(cards.some(c => c[0] === 'wood') && cards.some(c => c[0] === 'iron'), JSON.stringify(cards)); if (act) { assert.ok(w.intro.told.includes('wood')); assert.equal(w.intro.told.includes('iron'), w.stages.ore > 0, 'over once ore has come in, not before'); if (seed === 'd1') assert.ok(w.intro.told.includes('iron'), `${w.intro.told}`); } assert.deepEqual(INTRO_STEPS, ['from', 'to', 'train']);
});
