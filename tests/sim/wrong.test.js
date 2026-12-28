// Told what is wrong (W4, PLAN §124): a train that earns nothing for a month and why, each reason with and without its cause; two trains that send each other back;
// no money for three months; a via point in a station; the names of the works. First the player's save: told, and mended by the buttons of the messages alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { World } from '../../sim/world.js';
import { TICKS_PER_MONTH as MONTH } from '../../sim/clock.js';
import { flatWorld, lay } from './layouts.js';
import { Watch, alertText, fixes } from '../../ui/trainlist.js';
import { stopAt } from '../../ui/fixes.js';
import { Once } from '../../ui/teller.js';
import { ordersHtml } from '../../ui/orders.js';

const run = (w, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; };
const read = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(f, import.meta.url))));
const kinds = w => w.stuck.list.map(a => [a.kind, a.reason, ...a.ids]);
const VILLAGE = { w: 3, h: 3, built: 12, level: 1 };
/** A line with a depot at x = 5, stations at 20 and 100 with a village each (or only one far from both), and maybe one at 60 between them. */
function line({ people = true, middle = false, cls = 'station', sites = null } = {}) {
  const w = flatWorld('wrong', 160, 64), v = x => ({ ...VILLAGE, id: w.map.sites.villages.length, x: x - 1, y: 24, cx: x, cy: 25, name: `V${x}` }); if (sites) w.map.sites = sites; else for (const x of people ? [22, 102, ...(middle ? [62] : [])] : [148]) w.map.sites.villages.push(v(x));
  w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e5 }); lay(w, 5, 20, 2, 0, '130S');
  const d = w.stations.addDepot(5, 20), [a, b, c] = [20, 100, ...(middle ? [60] : [])].map(x => w.stations.add(x, 20, 4, cls)); assert.ok(d.id && a.id && b.id, `${d.why} ${a.why} ${b.why}`);
  const tr = w.trains.buy(d.id, 'tank', ['coach', 'coach']); assert.ok(tr.id); return { w, d, a, b, c, tr, set: o => w.orders.set(tr, o) };
}
const press = (w, f) => { const [id, s] = String(f.arg).split(',').map(Number), tr = w.trains.list.get(id); if (f.act === 'stopat') stopAt(w, tr, s); else if (f.act === 'todepot') w.orders.toDepot(tr, s || 0); else if (f.act === 'letgo') tr.hold = false; else assert.fail(f.act); };

test('the player\'s save: within a month it is told why train 1 earns nothing, and with what the messages offer both trains earn again', () => {
  const w = World.fromSave(read('players/fenley.stoom')); w.stores.have.coal = 500; const watch = new Watch(), told = [], look = () => { const n = watch.news(w); if (n) told.push(n.text); };
  const n = run(w, MONTH + 20, () => { if (w.tick % 20 === 0) look(); return w.stuck.list.some(a => a.kind === 'unpaid'); }); look(); const a = w.stuck.list.find(q => q.kind === 'unpaid'); assert.ok(a && n <= MONTH + 10, `after ${n}`);
  assert.deepEqual([a.reason, a.ids, a.station], ['one', [1], 2]); assert.match(told.at(-1), /^Train 1 calls at one station only: nobody can travel with it\. It drives through Fenley without stopping\./);
  const had = w.money.total.fares, fix = fixes(w, a); assert.deepEqual(fix.map(f => f.act), ['stopat', 'route']); assert.equal(fix[0].text, 'Stop at Fenley'); press(w, fix[0]); run(w, 10); assert.equal(w.stuck.list.length, 0, 'gone at once');
  assert.deepEqual(w.trains.list.get(1).orders.map(o => o.id), [2, 1]); w.trains.list.get(2).hold = false; run(w, 2 * MONTH, () => w.stuck.list.length > 0); const b = w.stuck.list[0]; assert.deepEqual([b?.reason, b?.ids], ['one', [2]]); press(w, fixes(w, b)[0]);
  run(w, 10); run(w, 6 * MONTH, () => { assert.deepEqual(kinds(w), []); return false; }); assert.ok(w.money.total.fares - had > 6000, `${w.money.total.fares - had}`); assert.ok([1, 2].every(id => w.money.trains.get(id).year.income > 0));
});

test('one real stop: told after a month, with a button for the station it drives through; not with two, nor when stopped or stored', () => {
  const { w, a, b, set, tr } = line(); set([{ id: b.id }]); run(w, MONTH - 30); assert.deepEqual(kinds(w), []); run(w, 60); assert.deepEqual(kinds(w), [['unpaid', 'one', tr.id]]); assert.deepEqual(fixes(w, w.stuck.list[0]).map(f => f.act), ['route']);
  tr.hold = true; run(w, 10); assert.deepEqual(kinds(w), []); tr.hold = false; run(w, MONTH - 30); assert.deepEqual(kinds(w), [], 'counted anew'); run(w, 60); assert.equal(kinds(w).length, 1);
  set([{ id: a.id, mode: 'pass' }, { id: b.id }]); run(w, MONTH + 60); assert.equal(fixes(w, w.stuck.list[0])[0].text, `Stop at ${a.name}`); press(w, fixes(w, w.stuck.list[0])[0]); assert.deepEqual(tr.orders.map(o => o.mode), ['auto', 'auto']);
  run(w, 10); for (let i = 0; i < 4 * MONTH; i++) { w.step(); assert.deepEqual(kinds(w), []); } assert.ok(w.money.total.fares > 0);
});

test('drives through the only place with people: told, with Stop there; not once it stops', () => {
  const { w, a, b, c, set, tr } = line({ middle: true }); w.map.sites.villages = w.map.sites.villages.filter(v => v.name === 'V62' || v.name === 'V22'); w.map.sites.villages.forEach((v, i) => { v.id = i; }); w.stations.version++;
  const t = w.stations.tiles(c)[1]; set([{ id: b.id }, { via: [t[0], t[1], 0] }]); w.orders.add(tr, a.id); w.map.sites.villages = [{ ...VILLAGE, id: 0, x: 61, y: 24, cx: 62, cy: 25, name: 'V62' }]; w.stations.version++;
  run(w, MONTH + 2000, () => w.stuck.list.length); assert.deepEqual(kinds(w), [['unpaid', 'through', tr.id]]); const [f, r] = fixes(w, w.stuck.list[0]); assert.deepEqual([f.act, r.act], ['stopat', 'route']); assert.match(alertText(w, w.stuck.list[0]), new RegExp(`drives through ${c.name} without stopping`)); press(w, f); assert.equal(tr.orders[1].id, c.id);
});

test('nobody at its stations, or no goods: told; with people or goods it earns and nothing is said', () => {
  const { w, a, b, set, tr } = line({ people: false }); set([{ id: a.id }, { id: b.id }]); run(w, MONTH + 1500, () => w.stuck.list.length); assert.deepEqual(kinds(w), [['unpaid', 'people', tr.id]]); assert.match(alertText(w, w.stuck.list[0]), /^Nobody waits at the stations of train 1\./);
  const q = line(); q.set([{ id: q.a.id }, { id: q.b.id }]); for (let i = 0; i < 4 * MONTH; i++) { q.w.step(); assert.deepEqual(kinds(q.w), []); } assert.ok(q.w.money.trains.get(q.tr.id).year.income > 0);
  tr.wagons = ['bigHopper']; run(w, MONTH + 1500, () => w.stuck.list.some(k => k.reason === 'goods')); assert.deepEqual(kinds(w), [['unpaid', 'goods', tr.id]]); assert.match(alertText(w, w.stuck.list[0]), /no goods/);
});

test('a train that waits until it is full, or at red for another: that is the reason named', () => {
  const { w, a, b, set, tr } = line({ people: false }); set([{ id: a.id, mode: 'full' }, { id: b.id }]); run(w, MONTH + 1500, () => w.stuck.list.length); assert.deepEqual(kinds(w), [['unpaid', 'full', tr.id]]); assert.match(alertText(w, w.stuck.list[0]), /until it is full/);
  // a slow one: it moves on and on in front of train 1, so that no alert of a train held up says it
  const E = w.stuck.earning, o = w.trains.buy(w.stations.addDepot(134, 20).id, 'tank', ['coach']); assert.ok(o.id); w.orders.set(o, [{ id: a.id }, { id: b.id }]); tr.calling = false; tr.behind = o.id; const say = E.unpaid(tr, MONTH); assert.deepEqual([say.reason, say.other], ['waits', o.id]);
  const al = { kind: 'unpaid', ids: [tr.id], behind: [], ...say }; assert.match(alertText(w, al), new RegExp(`^Train ${tr.name} waits for train ${o.name}, which `)); assert.deepEqual(fixes(w, al).map(f => [f.act, f.arg]), [['todepot', o.id], ['driveout', o.id]]);
  o.hold = true; assert.deepEqual(fixes(w, al)[0], { act: 'letgo', arg: o.id, icon: 'play', text: `Go (${o.name})`, tip: 'Let this train go on' }); assert.match(alertText(w, al), /was stopped by you/);
  o.hold = false; o.job.set(1, 1); const state = w.repair.state, n = E.notes.get(tr.id), since = n.since; w.repair.state = () => 'iron'; E.look(); assert.equal(n.since, since, 'it stands without iron: that counts'); w.repair.state = () => 'work'; E.look(); assert.equal(n.since, w.tick, 'that one mends the line: as it should be'); n.since = since; w.repair.state = state; o.job.clear();
  tr.behind = 0; tr.atRed = true; assert.match(alertText(w, { ...al, ...E.unpaid(tr, MONTH) }), /red signal/); tr.atRed = false; assert.notEqual(E.unpaid(tr, 0)?.reason, 'waits');
});

test('held up by one the player stopped: Go on that one, and the waiting train is not told of twice', () => {
  const { w, a, b, d, set, tr } = line(); set([{ id: b.id }, { id: a.id }]); run(w, 300); tr.hold = true; const o = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(o.id); w.orders.set(o, [{ id: b.id }, { id: a.id }]);
  run(w, MONTH + 1500); assert.deepEqual(kinds(w), [['held', undefined, tr.id]]); assert.deepEqual(w.stuck.list[0].behind, [o.id]); const [f] = fixes(w, w.stuck.list[0]); assert.equal(f.act, 'letgo'); press(w, f); run(w, 300); assert.deepEqual(kinds(w), []); assert.ok(tr.path.at(-1).x > 30);
});

test('a long line is not a fault: a first round longer than a month is let be, one that never comes to its end is not', () => {
  const { w, a, b, set, tr } = line(); set([{ id: b.id }, { id: a.id }]); run(w, 200); const E = w.stuck.earning, n = E.notes.get(tr.id); n.since = w.tick - MONTH * 1.5; n.calls = 1; assert.equal(E.unpaid(tr, 0), null); n.since = w.tick - MONTH * 4.1; assert.ok(E.unpaid(tr, 0)); n.since = w.tick - MONTH * 1.5; n.calls = 2; assert.ok(E.unpaid(tr, 0));
});

test('two trains on a line without a place to pass send each other back: both are named, with a way out; not with a passing place', () => {
  for (const pass of [false, true]) {
    const w = flatWorld('shuttle', 208, 96), Y = 44; w.map.sites.villages.push({ ...VILLAGE, id: 0, x: 20, y: 47, cx: 21, cy: 48, name: 'A' }, { ...VILLAGE, id: 1, x: 170, y: 47, cx: 171, cy: 48, name: 'B' }); w.stores.have.coal = 1e5; lay(w, 4, Y, 2, 0, '180S'); if (pass) lay(w, 80, Y, 2, 0, 'R 3S L 20S L 3S R');
    const a = w.stations.add(20, Y, 4), b = w.stations.add(170, Y, 4), t1 = w.trains.buy(w.stations.addDepot(4, Y).id, 'mixed', ['coach', 'coach']), t2 = w.trains.buy(w.stations.addDepot(183, Y).id, 'mixed', ['coach', 'coach']); assert.ok(t1.id && t2.id);
    w.orders.set(t1, [{ id: b.id }, { id: a.id }]); w.orders.set(t2, [{ id: a.id }, { id: b.id }]); const got = () => w.stuck.list.find(q => q.kind === 'shuttle'); let ever = false; run(w, 5 * MONTH, () => { ever ||= !!got(); return ever; });
    assert.equal(ever, !pass, `${pass}: ${JSON.stringify(kinds(w))}`); if (pass) { assert.deepEqual(kinds(w), []); continue; }
    assert.deepEqual(got().ids, [t1.id, t2.id]); assert.match(alertText(w, got()), new RegExp(`^Trains ${t1.name} and ${t2.name} send each other back`)); assert.equal(kinds(w).length, 1);
    run(w, MONTH, () => fixes(w, got() || { kind: '', ids: [0] })[0]?.act === 'todepot'); const f = fixes(w, got())[0]; assert.equal(f.act, 'todepot', 'one of them can get away'); press(w, f); const had = w.money.total.fares; run(w, 3 * MONTH); assert.equal(got(), undefined); assert.equal(w.trains.stored.size, 1); assert.ok(w.money.total.fares > had, 'the other earns');
  }
});

test('no money for three months: told once, by a message that goes when money comes; not before a train runs; saved; an old save counts the months it had', () => {
  const { w, a, b, set, tr } = line({ people: false }), once = new Once(), msgs = []; once.look(w); const look = n => { for (let i = 0; i < n; i++) { w.step(); if (i % 10 === 0) msgs.push(...once.look(w).filter(m => m.kind === 'poor')); } };
  look(4 * MONTH); assert.equal(msgs.length, 0, 'no train has a route'); set([{ id: a.id }, { id: b.id }]); look(4 * MONTH); assert.equal(msgs.length, 1); assert.equal(msgs[0].still(), true); assert.match(msgs[0].text, /three months/); look(3 * MONTH); assert.equal(msgs.length, 1, 'once');
  const s = JSON.parse(JSON.stringify(w.toSave())), w2 = World.fromSave(s, w.map); assert.deepEqual([w2.books.dry, w2.books.told], [w.books.dry, true]);
  w.money.earn(500, tr.id); look(MONTH); assert.deepEqual([w.books.dry, w.books.told], [0, false]); assert.equal(msgs[0].still(), false); look(4 * MONTH); assert.equal(msgs.length, 2, 'and again when it has come back');
  const old = World.fromSave(read('players/fenley.stoom')); assert.deepEqual([old.books.dry, old.books.told], [5, false]); const n = old.books.calls; run(old, MONTH); assert.equal(old.books.calls, n + 1);
});

test('a via point in a station: the list says the station\'s name and Drive through, a tap makes it a stop; twice in a row it is only taken off', () => {
  const { w, a, b, c, set, tr } = line({ middle: true }), t = w.stations.tiles(c)[0]; set([{ id: a.id }, { via: [t[0], t[1], 0] }, { id: b.id }, { via: [50, 20, 0] }]);
  const html = ordersHtml(w, tr); assert.match(html, new RegExp(`${c.name}</span><span class="how">\\s*<button data-mode="1"[^>]*>Drive through`)); assert.equal((html.match(/Via this track/g) || []).length, 1, 'the one on the open line');
  w.orders.cycle(tr, 3); assert.ok(tr.orders[3].via, 'that one has no station'); w.orders.cycle(tr, 1); assert.deepEqual(tr.orders.map(o => o.id), [a.id, c.id, b.id, 0]); assert.equal(tr.orders[1].mode, 'auto');
  set([{ id: a.id }, { id: c.id }, { via: [t[0], t[1], 0] }]); assert.ok(w.orders.stopAt(tr, 2)); assert.deepEqual(tr.orders.map(o => o.id), [a.id, c.id]); assert.equal(w.orders.stopAt(tr, 0), false, 'it stops there');
  const ask = ordersHtml(w, tr, { id: c.id }); assert.ok(ask.indexOf('viaStop') > 0 && ask.indexOf('viaStop') < ask.indexOf('viaThrough'), 'stopping first'); assert.match(ask, new RegExp(`Stop at ${c.name}`));
});

test('the works are called what the texts call them, also in older games, and so are their stations, unless the player gave a name', () => {
  const s = read('saves/v47.json.gz'), rows = s.game.rail.stations.stations, inds = rows.filter(q => q[9] >= 0); assert.ok(inds.length >= 4); assert.ok(inds.some(q => /Colliery/.test(q[1])) && inds.some(q => /Ironworks/.test(q[1])), inds.map(q => q[1]).join()); const own = inds.find(q => /Ironworks/.test(q[1])); own[1] = 'My Ironworks'; own[10] = 1;
  const w = World.fromSave(s), names = [...w.map.sites.industries.map(i => i.name), ...[...w.stations.list.values()].map(q => q.name)]; assert.ok(names.includes('My Ironworks')); assert.ok(!names.some(n => n !== 'My Ironworks' && /Colliery|Ironstone|Wood Yard|Ironworks/.test(n)), names.join());
  const TYPE = { sawmill: 'Sawmill', coalmine: 'Coal Mine', ironmine: 'Iron Mine', workshop: 'Wood Workshop', factory: 'Factory' }; for (const i of w.map.sites.industries) assert.ok(i.name.endsWith(TYPE[i.type]), i.name);
  for (const q of inds) if (q !== own) { const st = w.stations.list.get(q[0]), i = w.map.sites.industries.find(k => k.id === st.ind); assert.ok(st.name.startsWith(i.name), `${st.name} at ${i.name}`); }
});

test('a save from before v41 is told again what runs low', () => {
  const s = read('saves/v40.json.gz'); Object.assign(s.game.wood.stores.have, { wood: 5, iron: 5 }); const w = World.fromSave(s), once = new Once(), got = []; once.look(w); for (let i = 0; i < 40; i++) { w.step(); got.push(...once.look(w).map(m => m.id)); } assert.ok(got.includes('wood') && got.includes('iron'), got.join());
});
