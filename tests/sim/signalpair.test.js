// One signal for both directions (W0b, PLAN §128): two signals of one kind at one joint are one post, one lamp in two halves, one to the
// finger. For the trains and the save they stay two.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { flatWorld, lay } from './layouts.js';
import { wander } from './wander.js';
import { World } from '../../sim/world.js';
import { Camera } from '../../render/camera.js';
import { signalSpots, signalSprites, drawLamps, lampOf, lampSize, lighter, HALVES, halfOf, waySpot, markShape, screenWay, LAMPS } from '../../render/signals.js';
import { SignalTool, signalHtml } from '../../ui/signaltool.js';
import { menuItems } from '../../ui/signalmenu.js';
import { thingAt, FINGER } from '../../ui/worldtap.js';
import { planSignals, wholeLine, posts, standing, twin, partner, beside, kindPlan } from '../../sim/build/signalplan.js';
import { SIDE_FOR } from '../../sim/build/pieces.js';
import { PIECES } from '../../sim/track/bits.js';
import { MODELS } from '../../models/index.js';
import { T } from '../../ui/strings.js';

const ZOOMS = [2, 1, 0.5], M = T.signals.menu;
function view(w, x, y, vis) { const c = new Camera(w.map); c.resize(900, 700); c.vis = vis; c.x = (x - y) * 16; c.y = (x + y) * 8 - w.map.corner(x, y) * 8; return c; }
/** A line of heading h with n signals for both directions on joints `step` pieces apart; the kinds in turn. */
function row(h, n, kinds = ['block'], step = 1) {
  const w = wander(flatWorld(`pair${h}`)); w.money.cash = 1e6; const at = [[40, 44], [40, 20], [60, 20], [80, 20]][h]; lay(w, at[0], at[1], SIDE_FOR[h], h, '24S');
  const e = [...w.graph.edges.values()].sort((a, b) => b.pieces.length - a.pieces.length)[0], list = [];
  for (let i = 0; i < n; i++) { const [x, y, p, s] = e.pieces[8 + i * step], g = { x, y, p, s: PIECES[p].sides.find(q => q !== s) }, o = w.signals.beyond(g), k = kinds[i % kinds.length]; for (const q of [g, o]) assert.equal(w.signals.add(q.x, q.y, q.p, q.s, k), null); list.push(w.signals.get(g.x, g.y, g.p, g.s)); }
  return { w, list, mid: e.pieces[8 + (n >> 1) * step] };
}
const state = w => [...w.signals.list.values()].map(g => [g.x, g.y, g.p, g.s, g.kind].join()).sort().join(' ');
const tool = (w, cam) => new SignalTool({ world: () => w, cam: () => cam });
const player = n => JSON.parse(gunzipSync(readFileSync(new URL(`players/${n}.stoom`, import.meta.url))));

test('two of one kind at one joint are one post: one sprite with two arms, one spot, one lamp; two kinds stay two', () => {
  const { w, list: [g] } = row(0, 1), o = partner(w, g), cam = view(w, g.x, g.y, 1), sprites = () => { const l = []; signalSprites(w, (...a) => l.push(a), () => true); return l; };
  assert.equal(twin(w, g), o); assert.equal(posts(w).get(o).g, g); assert.equal(sprites().length, 1); assert.notEqual(sprites()[0][3], null, 'its other arm'); assert.equal(signalSpots(w, cam).length, 1);
  w.signals.add(o.x, o.y, o.p, o.s, 'path'); assert.equal(sprites().length, 2); assert.ok(sprites().every(s => s[3] === null)); assert.equal(signalSpots(w, cam).length, 2); assert.equal(standing(w).length, 2);
  w.signals.add(g.x, g.y, g.p, g.s, 'path'); assert.equal(sprites().length, 1, 'the same kind again: joined'); w.signals.remove(g.x, g.y, g.p, g.s); assert.equal(sprites().length, 1); assert.equal(sprites()[0][3], null);
  for (const k of ['block2', 'path2']) assert.equal(MODELS[`signal.${k}`].phases, 16);
});

test('a tap on foot, middle, lamp or arrow picks the pair, never half of it: alone, in a row, 3 zooms, 4 directions, both kinds', () => {
  for (const h of [0, 1, 2, 3]) for (const kinds of [['block'], ['path'], ['block', 'path']]) for (const n of [1, 5]) {
    const { w, mid, list } = row(h, n, kinds), was = state(w), first = new Set(list);
    for (const vis of ZOOMS) {
      const cam = view(w, mid[0], mid[1], vis), t = tool(w, cam), spots = signalSpots(w, cam); assert.equal(spots.length, n);
      for (const s of spots) for (const at of [s.foot, [s.x, s.y], s.lamp, s.arrow]) {
        t.forget(); t.tap(...at); assert.equal(t.got, s.g, `${h} ${kinds} ${n} ${vis}`); for (let i = 0; i < 3; i++) { t.tap(...at); assert.ok(first.has(t.got), 'the same tap again: another post or none, not its other half'); }
        if (n === 1 && at !== s.arrow) assert.equal(thingAt(w, cam, ...at, FINGER)?.of, s.g);
      }
      assert.equal(state(w), was);
    }
  }
});

test('its menu: One direction asks which, Delete takes both, another close by is a pair, a kind for both; prices and one Undo each', () => {
  for (const kind of ['block', 'path']) {
    const { w, list: [g], mid } = row(0, 1, [kind]), cam = view(w, mid[0], mid[1], 1), t = tool(w, cam), was = state(w), cash = w.money.cash, one = w.money.cost(kind === 'block' ? 150 : 1), item = k => menuItems(w, g).find(i => i.act === k);
    const price = -w.builder.signalCost([{ ...g, kind: null }]); assert.ok(price > 0 && (kind === 'path' || price === one / 2)); const back = () => { w.builder.undo(); assert.equal(state(w), was); assert.equal(w.money.cash, cash); };
    assert.ok(!item('turn') && !item('both')); assert.match(item('one').sub, /back/); assert.equal(item('delete').sub, M.back(T.build.money(2 * price)));
    for (const keep of [g, partner(w, g)]) {
      t.forget(); t.pick(g); t.act('one'); assert.equal(state(w), was, 'nothing yet'); assert.equal(t.status(), M.whichHint); t.tap(...waySpot(w, cam, keep));
      assert.equal(state(w), [keep.x, keep.y, keep.p, keep.s, kind].join()); assert.equal(t.got.s, keep.s); assert.equal(w.money.cash, cash + price); back(); assert.ok(posts(w).get(t.got).o, 'Undo: the pair, still picked');
    }
    t.act('one'); assert.equal(t.close(), true); assert.ok(t.got && !t.ways, 'Esc: back to the menu'); t.act('one'); t.tap(10, 10); assert.equal(state(w), was, 'far from both arrows: nothing');
    t.pick(g); t.act('delete'); assert.equal(w.signals.size, 0); assert.equal(w.money.cash, cash + 2 * price); back();
    t.pick(g); t.act('beside'); assert.ok(t.places.length === 2 && t.places.every(p => p.back)); assert.equal(item('beside').sub, T.build.money(4 * price)); const [s] = signalSpots(w, cam, [t.places[0]]); t.tap(...s.arrow); assert.equal(w.signals.size, 4); assert.equal(standing(w).length, 2); assert.equal(w.money.cash, cash - 4 * price); back();
    const to = kind === 'block' ? 'path' : 'block'; t.pick(g); t.click({ dataset: { sig: to } }); assert.ok([...w.signals.list.values()].every(q => q.kind === to)); assert.ok(posts(w).get(t.got).o); back(); assert.equal(kindPlan(w, g, 'oneway').why, 'shut');
    t.pick(g); t.click({ dataset: { sig: 'oneway' } }); assert.equal(state(w), was, 'two one-way signals would close the line');
  }
});

test('two kinds at one joint: each picked by itself, and one changed to the other\'s kind joins them', () => {
  const { w, list: [g], mid } = row(0, 1), o = partner(w, g), cam = view(w, mid[0], mid[1], 2), t = tool(w, cam); w.signals.add(o.x, o.y, o.p, o.s, 'path');
  const l = signalSpots(w, cam); assert.equal(l.length, 2); for (const s of l) { t.forget(); t.tap(...s.lamp); assert.equal(t.got, s.g); }
  t.pick(w.signals.get(o.x, o.y, o.p, o.s)); t.click({ dataset: { sig: 'block' } }); assert.equal(standing(w).length, 1); assert.ok(posts(w).get(t.got).o);
});

test('the bar\'s switch: a tap puts a pair, it is kept, one-way signals stay one way, the lesson\'s signal too', () => {
  const w = wander(flatWorld('bar')); w.money.cash = 1e6; lay(w, 40, 44, 2, 0, '24S'); const cam = view(w, 50, 44, 1), t = tool(w, cam), [x, y] = [450, 358];
  t.tap(x, y); assert.equal(w.signals.size, 1); w.builder.undo(); t.click({ dataset: { sig: 'ways' } }); assert.ok(t.two); t.forget(); const cash = w.money.cash; t.tap(x, y); assert.equal(w.signals.size, 2); assert.equal(standing(w).length, 1); assert.equal(cash - w.money.cash, w.money.cost(300)); t.tap(x, y); assert.ok(t.got); w.builder.undo(); assert.equal(w.signals.size, 0);
  t.forget(); t.click({ dataset: { sig: 'oneway' } }); assert.ok(!t.two); t.tap(x, y); assert.equal(w.signals.size, 1); w.builder.undo(); t.click({ dataset: { sig: 'block' } }); assert.ok(t.two, 'the choice is kept');
  t.near = () => ({ x: 45, y: 44, p: 0, s: 0 }); t.tap(x, y); assert.deepEqual([...w.signals.list.values()].map(g => g.kind), ['oneway']);
});

test('a row for both directions: pairs on the plain line; before each switch a path signal for its own direction only, none right after one', () => {
  const w = wander(flatWorld('rows')); w.money.cash = 1e6; lay(w, 4, 44, 2, 0, '60S'); lay(w, 10, 44, 2, 0, 'R 6S'); lay(w, 54, 44, 0, 4, 'R 6S'); const s = w.stations.add(30, 44, 4); assert.ok(s.id, s.why);
  const chain = wholeLine(w, { x: 25, y: 44, p: 0, s: 2 }), n = chain.length; assert.ok(n > 25, `${n}`);
  for (const kind of ['block', 'path']) for (const every of [4, 8]) {
    const p = planSignals(w, chain, kind, every, true), had = w.signals.size; assert.equal(p.why, null); assert.equal(w.builder.signals(p.signals).why, undefined); assert.equal(p.cost, w.builder.undoList.at(-1).cost);
    const all = standing(w), two = all.filter(g => posts(w).get(g).o), one = all.filter(g => !posts(w).get(g).o); assert.ok(two.length >= 2, `${two.length} pairs`); assert.ok(two.every(g => g.kind === kind));
    const at = g => chain.findIndex(q => q.x === g.x && q.y === g.y && q.p === g.p), on = g => g.s !== chain[at(g)].s;      // for the way of the chain?
    const ends = one.filter(g => !w.stations.stationAt(g.x, g.y)); assert.equal(ends.length, 2, JSON.stringify(ends)); assert.ok(ends.every(g => g.kind === 'path'));
    assert.ok(ends.every(g => (on(g) ? at(g) > n - 4 : at(g) < 4)), `each before its own switch ${ends.map(g => [on(g), at(g)])}`);
    const plat = all.filter(g => w.stations.stationAt(g.x, g.y)); assert.deepEqual(plat.map(on).sort(), [false, true], 'one at each end of the platform, for trains leaving it');
    assert.equal(planSignals(w, chain, kind, every, true).why, 'thereAlready'); w.builder.undo(); assert.equal(w.signals.size, had);
  }
  assert.deepEqual(planSignals(w, chain, 'oneway', 8, true).signals, planSignals(w, chain, 'oneway', 8).signals, 'one-way: as before');
});

test('the lamp: each half its own direction\'s, on the side its trains come from; small: red when both are, else the lighter', () => {
  assert.equal(lighter('stop', 'stop'), 'stop'); assert.equal(lighter('stop', 'wait'), 'wait'); assert.equal(lighter('go', 'stop'), 'go'); assert.equal(lighter('wait', 'go'), 'go');
  for (const h of [0, 1, 2, 3]) for (const vis of [2, 1, 0.5]) {
    const { w, list: [g], mid } = row(h, 1, ['path']), o = partner(w, g), cam = view(w, mid[0], mid[1], vis), all = ['go', 'wait', 'stop'];
    assert.deepEqual(halfOf(w, cam, g).map(v => -v + 0), halfOf(w, cam, o).map(v => v + 0)); const [s] = signalSpots(w, cam), r = lampSize(w, cam, g);
    for (const a of all) for (const b of all) {
      w.signals.shows = q => ({ go: (q === g ? a : b) === 'go', wait: (q === g ? a : b) === 'wait', id: 0 }); assert.equal(lampOf(w, g), a);
      const px = new Map(); let clip = null; const ctx = { fillStyle: '', save() {}, restore() { clip = null; }, beginPath() {}, rect(...q) { clip = q; }, clip() {}, fillRect(x, y, W, H) { for (let j = y; j < y + H; j++) for (let i = x; i < x + W; i++) if (!clip || (i >= clip[0] && j >= clip[1] && i < clip[0] + clip[2] && j < clip[1] + clip[3])) px.set(`${i},${j}`, this.fillStyle); } };
      drawLamps(ctx, w, cam); const [hx, hy] = halfOf(w, cam, g), X = Math.round(s.lamp[0] / 2) * 2, Y = Math.round(s.lamp[1] / 2) * 2, k = r - 3, here = [px.get(`${X + hx * k},${Y + hy * k}`), px.get(`${X - hx * k},${Y - hy * k}`)], col = v => [...px.values()].filter(c => c === LAMPS[v]).length;
      assert.equal(r >= HALVES, vis >= 1); if (r < HALVES) { assert.ok(col(lighter(a, b)) > 0 && all.every(v => v === lighter(a, b) || !col(v)), `${vis}: ${a} ${b}`); continue; }
      const near = (x, y, v) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (px.get(`${x + i},${y + j}`) === LAMPS[v]) return true; return false; };
      assert.ok(near(X + hx * k, Y + hy * k, a) && near(X - hx * k, Y - hy * k, b), `heading ${h}, ${vis}x, ${a} and ${b}: ${here}`); for (const v of all) assert.equal(col(v) > 0, v === a || v === b, `${vis}: only its two colours`);
    }
  }
});

test('one arrow with two heads', () => {
  for (const h of [0, 1, 2, 3]) { const { w, list: [g], mid } = row(h, 1), cam = view(w, mid[0], mid[1], 2), p = markShape(w, cam, g), one = markShape(w, cam, g, false, false); assert.equal(p.length, 10); assert.equal(one.length, 3); const m = [0, 1].map(i => p.reduce((n, q) => n + q[i], 0) / 10), q = p.map(v => v.map((c, i) => 2 * m[i] - c)); for (const v of q) assert.ok(p.some(u => Math.hypot(u[0] - v[0], u[1] - v[1]) < 0.01), 'the same both ways'); }
});

test('its panel without the tool: both directions, what each shows and which train it waits for; the button makes one', () => {
  const { w, list: [g] } = row(0, 1), o = partner(w, g), d = w.stations.addDepot(40, 44), tr = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(tr.id);
  for (let i = 0; i < 3000 && w.signals.shows(o).id !== tr.id; i++) w.step(); const h = signalHtml(w, o); assert.equal(h, signalHtml(w, g), 'the same whichever half');
  assert.ok(h.includes(T.signals.forBoth) && h.includes(T.signals.going(screenWay(g))) && h.includes(T.signals.going(screenWay(o)))); assert.equal(h.match(/class="lamp/g).length, 2); assert.ok(h.includes(T.signals.state.busy(tr.name)) && h.includes(`data-train="${tr.id}"`)); assert.ok(!h.includes('turnSignal') && !h.includes('bothSignal'));
  w.signals.remove(o.x, o.y, o.p, o.s); const one = signalHtml(w, g); assert.ok(/data-act="bothSignal"[^>]*>/.test(one) && one.includes(T.build.money(w.money.cost(150)))); assert.ok(!/data-act="bothSignal"[^>]*disabled/.test(one));
  w.signals.add(g.x, g.y, g.p, g.s, 'oneway'); const shut = signalHtml(w, w.signals.get(g.x, g.y, g.p, g.s)); assert.ok(/data-act="bothSignal"[^>]*disabled/.test(shut) && shut.includes(M.no.shut), 'off, with the reason');
  assert.deepEqual([0, 1].map(i => screenWay([g, o][i])), ['↘', '↖']);
});

test('nothing changes for the trains or in a save: the player\'s 26 signals are 21 posts and its trains run as before', () => {
  const w = World.fromSave(player('fenley2')), was = state(w); w.stores.have.coal = 1e4; assert.equal(w.signals.size, 26); assert.equal(standing(w).length, 21); assert.equal(beside(w, standing(w)[0]).length >= 0, true);
  for (let i = 0; i < 6000; i++) w.step(); assert.equal(w.hash(), '11901eb2', '(save v51 adds `red` to each train: 0 here; b2acf656 until Y1, PLAN §132.1: the place where a train stops to set back is rounded to a millionth of a tile, so that a loaded game goes on the same; coal, wear and loads differ from the ninth decimal, all else is the same; 81656f78 until save v49, PLAN §122.8: only the new field `inside` is added, trains, money, passengers and works the same byte for byte) as before this step (since save v48 the books know of months without money, PLAN §124: 92d943c7 until then, the trains, money and passengers the same byte for byte; since W3 its trains wait where they can pass and turn back less, PLAN §126: 38f566c1 until then; 3fa1edd6 until save v45, which adds the trains in storage: without those fields the save is the same byte for byte; with coal in store since v46, which adds what trains know of coal: again the same without those fields)'); assert.equal(state(w), was); assert.equal(state(World.fromSave(JSON.parse(JSON.stringify(w.toSave())))), was);
});
