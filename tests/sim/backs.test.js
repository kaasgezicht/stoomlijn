// Trains that stand nose to nose: one backs up to where the other can pass, also over a switch and forward onto the free track beside, the repair engine leaves that
// track, and the player is told (Y1, PLAN §132.1). The player's save under.stoom: four trains at a passing place of three tracks, and the repair engine on the third.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { World } from '../../sim/world.js';
import { aside, away, inBypass } from '../../sim/rail/aside.js';
import { Backs, OFTEN, SEASON } from '../../sim/rail/backs.js';
import { Watch, listHtml } from '../../ui/trainlist.js';
import { asks, before } from '../../sim/rail/turns.js';
import { flatWorld, lay, touching } from './layouts.js';

const load = () => { const w = World.fromSave(JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('players/under.stoom', import.meta.url))))); w.stores.have.coal = 5000; return w; }, FOUR = [6, 7, 8, 10];

// Two hours: 5 got stuck in the first one until no train took the last free track of a passing place while another came the other way (meet.js, full); 6 and 11 in the
// second, until the repair engine let all by that wait at a red signal for its block, and passed one itself to make room (orders.js, waited; signals.js, taken).
for (const late of [0, 5, 6, 11]) test(`the player's save under: the four trains get out of it by themselves and run for two hours (${late ? `one held up for ${late * 97} steps first` : 'as saved'})`, () => {
  const w = load(), T = FOUR.map(id => w.trains.list.get(id)); if (late) { const t = T[late % 4]; t.hold = true; for (let i = 0; i < late * 97; i++) w.step(); t.hold = false; }
  const o = T.map(t => ({ calls: 0, first: 0, last: 0, st: t.station })), cash = w.money.cash; let hour = 0;
  for (let i = 1; i <= 72000; i++) { w.step(); w.stores.have.coal = 5000; if (i % 50 === 0) assert.deepEqual(touching(w), []); T.forEach((t, k) => { const q = o[k]; if (t.station && t.station !== q.st) { q.calls++; q.first ||= i; q.last = i; } q.st = t.station; }); if (i === 36000) { hour = w.money.cash - cash; assert.ok(o.every(q => q.calls >= 4), JSON.stringify(o)); } }
  const says = JSON.stringify({ o, hour, all: w.money.cash - cash }); if (process.env.SAY) console.log(says); assert.ok(o.every(q => q.calls >= 9), says); assert.ok(o.every(q => q.last > 56000), says); assert.ok(o.every((q, k) => q.first > 0 && q.first <= (k < 2 ? 2000 : 15000)), says);      // 8 and 10 have some 900 tiles to go to their first stop, through the same single lines
  assert.ok(hour > 5e5 && w.money.cash > cash + 1.2e6, says);
  assert.ok(w.stuck.backs.places.length >= 1);
});

test('the game saved while a train is backing up goes on the same', () => {
  const w = load(); for (let i = 0; i < 500 && !w.trains.list.get(6).any; i++) w.step(); assert.ok(w.trains.list.get(6).any > 1); for (let i = 0; i < 15; i++) w.step();
  const v = World.fromSave(JSON.parse(JSON.stringify(w.toSave()))); for (let i = 0; i < 3000; i++) { w.step(); v.step(); } assert.equal(v.hash(), w.hash());
});

/** A line with a passing place (three tracks: four switches), a repair engine without work on one of its tracks. */
function place(where) {
  const Y = 44, w = flatWorld('away', 160, 96); lay(w, 4, Y, 2, 0, '140S'); assert.ok(lay(w, 60, Y, 2, 0, 'R 3S L 20S L 3S R')); assert.ok(lay(w, 110, Y, 2, 0, 'L 12S'));
  const a = w.stations.add(20, Y, 4), b = w.stations.add(130, Y, 4), d = w.stations.addDepot(4, Y), c = w.trains.buy(d.id, 'crane', []); assert.ok(a.id && b.id && c.id, c.why);
  const e = [...w.graph.edges.values()].find(e => where(e, Y)), at = e.pieces.length >> 1; c.path = e.pieces.slice(at - 3, at + 1).map(([x, y, p, s]) => ({ x, y, p, s })); c.d = 0.5; c.hold = false; w.trains.refreshOcc();
  const t = w.trains.buy(d.id, 'mixed', ['coach']); w.orders.set(t, [{ id: b.id }, { id: a.id }]); return { w, c, t, e };
}
test('a repair engine without work leaves a passing place when a train needs it, for a track nobody uses, and stands still there', () => {
  const { w, c, t } = place((e, Y) => e.pieces.length > 12 && e.pieces.length < 40 && e.pieces.every(q => q[0] > 55 && q[0] < 100) && e.pieces.some(q => q[1] > Y)); assert.ok(inBypass(w, c)); assert.ok(away(w, c));
  const was = c.path.at(-1); for (let i = 0; i < 200; i++) w.step(); assert.equal(c.path.at(-1), was, 'not by itself: without work it stands still');
  t.behind = c.id; assert.ok(w.orders.sendOff(t)); t.behind = 0; for (let i = 0; i < 3000 && (c.any || c.v); i++) w.step();
  assert.equal(c.any, false); assert.equal(c.v, 0); assert.ok(!inBypass(w, c), JSON.stringify(c.path.at(-1))); const at = c.path.at(-1); for (let i = 0; i < 1000; i++) w.step(); assert.equal(c.path.at(-1), at); assert.ok(w.orders.idle(c));
});
test('a repair engine the player stopped is not sent off', () => { const { w, c, t } = place((e, Y) => e.pieces.length > 12 && e.pieces.length < 40 && e.pieces.some(q => q[1] > Y)); c.hold = true; t.behind = c.id; assert.equal(w.orders.sendOff(t), false); });

test('the player is told the first time trains back up at a place, and that it keeps happening there; each once', () => {
  const w = load(), watch = new Watch(); w.stuck.list = []; const news = () => { const out = []; for (let n; (n = watch.news(w)); ) out.push(n.text); return out.join(' | '); }; news();
  const [a, b] = [6, 10].map(i => w.trains.list.get(i)), B = w.stuck.backs; B.note(a, b.id); assert.match(news(), /Train 6 backed up to let train 10 pass near \w+/); assert.equal(news(), '');
  B.note(b, a.id); assert.equal(news(), '', 'not each time'); assert.doesNotMatch(listHtml(w, () => '', 'number'), /keep backing up/); for (let i = B.count(B.places[0]); i < OFTEN; i++) B.note(a, b.id);
  assert.match(news(), /Trains keep backing up near \w+: 3 times/); assert.equal(news(), ''); assert.match(listHtml(w, () => '', 'number'), /keep backing up/); assert.equal(B.often.length, 1);
  w.tick += SEASON; assert.equal(B.often.length, 0, 'a season without: over'); assert.equal(news(), ''); assert.doesNotMatch(listHtml(w, () => '', 'number'), /keep backing up/);
});
test('places near each other count as one, others apart', () => {
  const at = (x, y) => ({ id: 1, path: [{ x, y }] }), b = new Backs({ tick: 0 }); b.note(at(10, 10)); b.note(at(20, 12)); b.note(at(90, 12)); assert.deepEqual(b.places.map(p => b.count(p)), [2, 1]);
});
test('a train that has nobody in its way does not back up', () => { const w = load(); assert.equal(aside(w, w.trains.list.get(4)), null); });
test('from a red signal goes first who has stood there longest, whatever its number', () => {
  const w = load(); let seen = 0;
  for (let i = 0; i < 40000 && seen < 3; i++) {
    w.step(); for (const t of w.trains.list.values()) {
      const b = before(w, t); if (!b.length || !b.every(o => o.red < t.red) || b.some((o, k) => k && o.red < b[k - 1].red)) { assert.ok(!b.length, 'in order'); continue; }
      const first = b[0], order = [], run = w.trains.run; const all = [...w.trains.list.values()]; if (all.indexOf(first) < all.indexOf(t) || t.behind !== first.behind) continue; while (!asks(w, t)) w.tick++;      // t, earlier in the list, asks now: the other one has to be asked before it
      w.trains.run = (o, turn) => order.push([o.id, !!turn]); w.trains.step(); w.trains.run = run; const at = id => order.findIndex(q => q[0] === id);
      assert.ok(at(first.id) < at(t.id) && order[at(first.id)][1], JSON.stringify(order)); assert.equal(order.length, w.trains.list.size, 'each once'); seen++; break;
    }
  }
  assert.ok(seen > 0);
  const t = w.trains.list.get(4); assert.equal(t.v > 0 && t.red > 0, false, 'one that runs does not wait');
});
