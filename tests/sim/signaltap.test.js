// Signals in tight places (T1, PLAN §120): a tap on a signal as it is drawn picks it and never changes it; its menu; arrows and lamps with room between them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay } from './layouts.js';
import { wander } from './wander.js';
import { Camera } from '../../render/camera.js';
import { toScreen } from '../../render/ghost.js';
import { signalSpots, signalMark, markShape, lampSize, waySpot } from '../../render/signals.js';
import { SignalTool } from '../../ui/signaltool.js';
import { placeMenu, menuItems } from '../../ui/signalmenu.js';
import { thingAt, FINGER } from '../../ui/worldtap.js';
import { beside, bothWays, oneWay, kindPlan, nextJoint, partner } from '../../sim/build/signalplan.js';
import { SIDE_FOR } from '../../sim/build/pieces.js';
import { PIECES } from '../../sim/track/bits.js';
import { T } from '../../ui/strings.js';

const ZOOMS = [2, 1, 0.5];
function view(w, x, y, vis) { const c = new Camera(w.map); c.resize(900, 700); c.vis = vis; const Z = w.map.corner(x, y) * 8; c.x = (x - y) * 16; c.y = (x + y) * 8 - Z; return c; }
/** A line of heading h; n signals on joints next to each other, in its middle. all: the kinds in turn. */
function row(h, n, { both = false, kinds = ['block'] } = {}) {
  const w = wander(flatWorld(`row${h}`)); w.money.cash = 1e6; const at = [[40, 44], [40, 20], [60, 20], [80, 20]][h]; lay(w, at[0], at[1], SIDE_FOR[h], h, '24S');
  const e = [...w.graph.edges.values()].sort((a, b) => b.pieces.length - a.pieces.length)[0], out = [];
  for (let i = 0; i < n; i++) { const [x, y, p, s] = e.pieces[10 + i], g = { x, y, p, s: PIECES[p].sides.find(q => q !== s) }; const k = kinds[i % kinds.length]; assert.equal(w.signals.add(g.x, g.y, g.p, g.s, k), null); if (both) { const o = w.signals.beyond(g); w.signals.add(o.x, o.y, o.p, o.s, k); } out.push(w.signals.get(g.x, g.y, g.p, g.s)); }
  return { w, list: out, mid: e.pieces[10 + (n >> 1)] };
}
const state = w => [...w.signals.list.values()].map(g => [g.x, g.y, g.p, g.s, g.kind].join()).sort().join(' ');
const tool = (w, cam) => new SignalTool({ world: () => w, cam: () => cam });

test('a tap on foot, middle, lamp or arrow picks that signal: every zoom, every direction, alone, in a row, in pairs; nothing changes', () => {
  let n = 0;
  for (const h of [0, 1, 2, 3]) for (const [count, opt] of [[1, {}], [1, { both: true }], [5, {}], [5, { kinds: ['block', 'path', 'oneway'] }], [5, { both: true }]]) {
    const { w, mid } = row(h, count, opt), was = state(w), cash = w.money.cash;
    for (const vis of ZOOMS) {
      const cam = view(w, mid[0], mid[1], vis), t = tool(w, cam);
      for (const s of signalSpots(w, cam)) for (const [name, at] of [['foot', s.foot], ['middle', [s.x, s.y]], ['lamp', s.lamp], ['arrow', s.arrow]]) {
        t.forget(); t.tap(...at); assert.equal(t.got, s.g, `heading ${h}, ${count} ${JSON.stringify(opt)}, ${vis}x: its ${name}`); n++;
        t.tap(...at); t.tap(...at); assert.ok(t.got, 'the same tap again keeps one picked'); assert.equal(state(w), was); assert.equal(w.money.cash, cash);
      }
    }
  }
  assert.ok(n > 500, `${n}`);
});

test('no tap anywhere changes, turns or removes a signal; a tap on track with room puts one there, and the same tap again picks it', () => {
  let put = 0;
  for (const h of [0, 1, 2, 3]) for (const vis of ZOOMS) {
    const { w, mid } = row(h, 2, { kinds: ['path', 'block'] }), cam = view(w, mid[0], mid[1], vis), was = state(w);
    for (let y = 250; y < 450; y += 9) for (let x = 350; x < 550; x += 9) {
      const t = tool(w, cam); t.tap(x, y); const now = state(w);
      if (now === was) continue;
      assert.ok(was.split(' ').every(k => now.split(' ').includes(k)) && w.signals.size === 3, `${was} -> ${now}`); put++;
      assert.equal(t.got, null, 'nothing picked yet'); t.tap(x, y); assert.ok(t.got && state(w) === now, 'its menu, never gone'); assert.ok(!was.includes([t.got.x, t.got.y, t.got.p, t.got.s, t.got.kind].join()), `the new one (heading ${h}, ${vis}x, ${x},${y})`);
      w.builder.undo(); assert.equal(state(w), was);
    }
  }
  assert.ok(put > 300, `${put}`);
});

test('too close to tell apart: the same tap again picks the next one within reach, all of them in turn', () => {
  const { w, mid } = row(1, 5), cam = view(w, mid[0], mid[1], 1), t = tool(w, cam), s = signalSpots(w, cam)[2], seen = new Set();
  for (let i = 0; i < 5; i++) { t.tap(s.x, s.y); seen.add(t.got); } assert.ok(seen.size >= 4, `${seen.size}`);
  cam.x += 30; const again = signalSpots(w, cam)[2], one = t.got; t.tap(again.x, again.y); assert.notEqual(t.got, one, 'also when the map has moved');
});

test('beside track and signals a tap closes the menu and does nothing more; Esc too', () => {
  const { w, mid } = row(0, 1), cam = view(w, mid[0], mid[1], 1), t = tool(w, cam), s = signalSpots(w, cam)[0], was = state(w);
  t.tap(...s.lamp); assert.ok(t.got); t.tap(450, 120); assert.equal(t.got, null); assert.equal(t.msg, ''); assert.equal(state(w), was);
  t.tap(...toScreen(cam, 45.5 * 16, 44.5 * 16, w.track.sideZ(45, 44, 0) * 2)); assert.equal(w.signals.size, 2); t.tap(...s.lamp); t.close(); t.tap(...s.lamp); assert.equal(t.got, s.g, 'not the one put before'); t.close();
  t.tap(450, 120); assert.match(t.msg, /Tap on track/); t.tap(...s.lamp); assert.equal(t.close(), true); assert.equal(t.close(), false);
});

test('without the tool a tap on foot or lamp finds the signal too', () => {
  for (const h of [0, 1, 2, 3]) { const { w, mid } = row(h, 1); for (const vis of [2, 1]) { const cam = view(w, mid[0], mid[1], vis); for (const s of signalSpots(w, cam)) for (const at of [s.foot, [s.x, s.y], s.lamp]) assert.equal(thingAt(w, cam, ...at, FINGER)?.of, s.g); } }
});

test('the menu: every action with its price, one Undo each', () => {
  const { w, list: [g0], mid } = row(0, 1), cam = view(w, mid[0], mid[1], 1), t = tool(w, cam), cash = w.money.cash, was = state(w), price = w.builder.signalCost([{ ...nextJoint(w, g0), kind: 'block' }]); assert.ok(price > 0);
  const pick = () => { t.forget(); t.pick([...w.signals.list.values()][0]); }, back = () => { w.builder.undo(); assert.equal(state(w), was); assert.equal(w.money.cash, cash); };
  pick(); t.act('turn'); assert.equal(w.money.cash, cash); assert.notEqual(state(w), was); assert.ok(t.got, 'stays picked'); assert.equal(t.got.s, 2); back(); assert.equal(t.got?.s, 0, 'Undo turns it back, still picked');
  pick(); t.act('both'); assert.equal(w.signals.size, 2); assert.equal(w.money.cash, cash - price); assert.ok(partner(w, t.got)); assert.ok(!menuItems(w, t.got).some(i => i.act === 'turn'), 'a pair has no direction to change');
  const one = t.got; t.act('one'); assert.equal(w.signals.size, 2, 'it asks which'); t.tap(...waySpot(w, cam, one)); assert.equal(w.signals.size, 1); assert.equal(t.got, one); assert.equal(w.money.cash, cash - price / 2); w.builder.undo(); assert.equal(w.signals.size, 2); back();
  pick(); t.act('beside'); assert.equal(t.places.length, 2); assert.equal(w.signals.size, 1, 'nothing yet'); const [b, a] = t.places, [sa] = signalSpots(w, cam, [a]);
  t.tap(sa.arrow[0] + 40, sa.arrow[1] + 20); assert.equal(w.signals.size, 2); assert.deepEqual([t.got.x, t.got.s, t.got.kind], [a.x, a.s, 'block'], 'the nearer ring, the same kind and direction, picked in turn'); assert.equal(w.money.cash, cash - price); assert.equal(a.x - b.x, 2); back(); assert.equal(t.got, null, 'gone again: no menu');
  pick(); t.act('beside'); t.tap(20, 20); assert.equal(w.signals.size, 1, 'far from both: nothing'); assert.ok(t.got && !t.places);
  pick(); t.act('delete'); assert.equal(w.signals.size, 0); assert.equal(t.got, null); assert.equal(w.money.cash, cash + price / 2); back();
  pick(); t.click({ dataset: { sig: 'path' } }); assert.equal(t.got.kind, 'path'); assert.equal(t.kind, 'block', 'the next one stays as chosen'); back();
  t.forget(); t.click({ dataset: { sig: 'path' } }); assert.equal(t.kind, 'path'); assert.equal(state(w), was, 'without one picked: the next one\'s kind');
});

test('another close by: the nearest free joint before and after, past signals that stand there, none past a switch or the end', () => {
  const { w, list } = row(0, 3), mid = list[1], l = beside(w, mid); assert.deepEqual(l.map(q => q.x), [mid.x - 2, mid.x + 2]); assert.ok(l.every(q => q.s === mid.s && q.kind === 'block'));
  const v = wander(flatWorld('by')); lay(v, 4, 44, 2, 0, '20S'); lay(v, 12, 44, 2, 0, 'R 6S'); v.signals.add(5, 44, 0, 0, 'path'); const g = v.signals.get(5, 44, 0, 0), all = [];
  for (let q = beside(v, g).at(-1); q && q.x > 5; q = beside(v, v.signals.get(q.x, q.y, q.p, q.s)).filter(e => e.x > q.x)[0]) { v.signals.add(q.x, q.y, q.p, q.s, q.kind); all.push(q.x); }
  assert.ok(all.length >= 4 && all.at(-1) < 12, `${all}`); const last = v.signals.get(all.at(-1), 44, 0, 0), item = menuItems(v, last).find(i => i.act === 'beside'); assert.deepEqual(beside(v, last).map(q => q.x), [4]); assert.ok(!item.off);
  v.signals.add(4, 44, 0, 0, 'path'); const full = menuItems(v, last).find(i => i.act === 'beside'); assert.ok(full.off && full.sub === T.signals.menu.no.full, 'off, with the reason');
});

test('what can\'t be done is off with the reason: a bridge, one-way signals, a train coming, no money', () => {
  const w = wander(flatWorld('span')), M = T.signals.menu.no; lay(w, 4, 44, 2, 0, '40S'); w.money.cash = 1e6; const items = g => Object.fromEntries(menuItems(w, g).map(i => [i.act, i]));
  w.signals.add(20, 44, 0, 0, 'block'); let g = w.signals.get(20, 44, 0, 0); const real = w.signals.whyNot.bind(w.signals); w.signals.whyNot = (x, y, p, s) => (x === 21 ? 'span' : real(x, y, p, s));      // as if the next tile were a bridge
  assert.deepEqual([items(g).turn, items(g).both].map(i => [i.off, i.sub]), [[true, M.span], [true, M.span]]); assert.deepEqual(beside(w, g).map(q => q.x), [19]); w.signals.whyNot = real;
  const t = tool(w, view(w, 20, 44, 1)); t.pick(g); w.money.cash = 0; w.money.loan = 0; assert.ok(items(g).both.off && items(g).both.sub === M.money && items(g).beside.off && !items(g).turn.off && !items(g).delete.off); t.act('both'); assert.match(t.msg, /red/); assert.equal(w.signals.size, 1); w.money.cash = 1e6;
  t.click({ dataset: { sig: 'oneway' } }); g = t.got; assert.equal(g.kind, 'oneway'); assert.ok(items(g).both.off && items(g).both.sub === M.shut); assert.equal(bothWays(w, g).why, 'shut');
  t.click({ dataset: { sig: 'block' } }); t.act('both'); assert.equal(kindPlan(w, t.got, 'oneway').why, 'shut', 'nor by changing one of a pair'); t.act('one'); t.tap(...waySpot(w, view(w, 20, 44, 1), t.got)); assert.equal(oneWay(w, t.got).why, 'single');
  // a train that comes from behind: no one-way signal in its face
  const d = w.stations.addDepot(4, 44), tr = w.trains.buy(d.id, 'tank', ['coach']); w.signals.remove(20, 44, 0, 0); w.signals.add(21, 44, 0, 2, 'block'); g = w.signals.get(21, 44, 0, 2);
  for (let i = 0; i < 2000 && !w.claims.res.has(w.claims.key({ x: 21, y: 44, p: 0 })); i++) w.step(); assert.equal(w.claims.res.get(w.claims.key({ x: 21, y: 44, p: 0 })), tr.id);
  assert.deepEqual([kindPlan(w, g, 'oneway').why, kindPlan(w, g, 'oneway').id], ['coming', tr.id]); assert.equal(kindPlan(w, g, 'path').why, null);
  w.signals.remove(21, 44, 0, 2); w.signals.add(20, 44, 0, 0, 'oneway'); g = w.signals.get(20, 44, 0, 0); assert.deepEqual([items(g).turn.off, items(g).turn.sub], [true, M.coming(tr.name)]);
});

test('arrows in a row on neighbouring joints never touch, nor do lamps; where there is no room only the picked signal has one', () => {
  const ctx = () => { const px = new Set(); return { px, fillStyle: '', fillRect(x, y, a, b) { for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) px.add(`${i},${j}`); } }; };
  for (const h of [0, 1, 2, 3]) for (const both of [false, true]) for (const vis of [4, ...ZOOMS]) {
    const { w, list, mid } = row(h, 5, { both }), cam = view(w, mid[0], mid[1], vis), seen = new Map(), say = `heading ${h}, ${both ? 'pairs' : 'one way'}, ${vis}x`;
    for (const g of w.signals.list.values()) { const c = ctx(); signalMark(c, w, cam, g, '#ffffff'); const joint = Math.min(w.signals.end(g.x, g.y, g.p, g.s), ...(partner(w, g) ? [w.signals.end(...['x', 'y', 'p', 's'].map(k => partner(w, g)[k]))] : [])); for (const k of c.px) { assert.ok(!seen.has(k) || seen.get(k) === joint, `${say}: arrows touch at ${k}`); seen.set(k, joint); } }
    assert.equal(seen.size > 0, !!markShape(w, cam, list[2])); if (vis >= 2) assert.ok(seen.size, `${say}: there is room`); if (vis === 0.5) assert.equal(seen.size, 0, say); assert.ok(markShape(w, cam, list[2], true), 'the picked one always');
    const at = list.map(g => signalSpots(w, cam, [g])[0].lamp); for (let i = 1; i < 5; i++) assert.ok(lampSize(w, cam, list[i]) + lampSize(w, cam, list[i - 1]) <= Math.max(4, Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]) + 0.01), `${say}: lamps`);
  }
  const { w, list: [g], mid } = row(0, 1), l = v => { const [a, b, c] = markShape(w, view(w, mid[0], mid[1], v), g); return Math.hypot(a[0] - (b[0] + c[0]) / 2, a[1] - (b[1] + c[1]) / 2) + 4; }; assert.ok(Math.abs(l(2) - 24) < 1 && Math.abs(l(1) - 12) < 1, `${l(2)}, ${l(1)}`);
  assert.equal(lampSize(w, view(w, mid[0], mid[1], 1), g), 6, 'a lamp alone keeps its size');
});

test('the menu stands beside its signal, whole on the screen, over as little as can be', () => {
  for (const [W, H, top, low] of [[390, 780, 60, 150], [780, 390, 50, 102], [1280, 800, 60, 120], [320, 640, 60, 150]]) {
    const area = { l: 6, t: top, r: W - 6, b: H - low }, w = H < 480 ? 280 : Math.min(326, W - 12), h = 158, zoom = { l: W - 60, t: H - low - 160, r: W, b: H - low };
    for (let x = area.l; x <= area.r; x += 13) for (let y = area.t; y <= area.b; y += 13) {
      const keep = { l: x - 28, t: y - 40, r: x + 28, b: y + 24 }, m = placeMenu(w, h, keep, area, [zoom]); assert.notEqual(m.side, 'none', `${W}x${H} at ${x},${y}`);
      assert.ok(m.x >= area.l && m.y >= area.t && m.x + w <= area.r && m.y + h <= area.b, 'whole'); assert.ok(m.x >= keep.r || m.x + w <= keep.l || m.y >= keep.b || m.y + h <= keep.t, 'not over it');
    }
  }
  assert.equal(placeMenu(100, 80, { l: 480, t: 280, r: 520, b: 320 }, { l: 0, t: 0, r: 1000, b: 600 }, [{ l: 520, t: 0, r: 1000, b: 600 }]).side, 'left'); assert.equal(placeMenu(100, 80, { l: 480, t: 280, r: 520, b: 320 }, { l: 0, t: 0, r: 1000, b: 600 }, [], 'below').side, 'below', 'it stays where it is');
});
