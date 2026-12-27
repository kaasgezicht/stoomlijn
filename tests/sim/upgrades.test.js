// The five upgrades of S6 (PLAN §118.7): what each does, that it can be undone, that a save keeps it, and what it changes to be seen; brakes bought and given back while trains run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { GOALS, STOCK, TRACK } from '../../sim/data.js';
import { GOAL_LIST, opensOf } from '../../sim/goals.js';
import { MADE } from '../../sim/rail/upgrades.js';
import { layPath } from '../../sim/track/lay.js';
import { goalText, goalsHtml } from '../../ui/upgrades.js';
import { flatWorld, bigNetwork, touching } from './layouts.js';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { trackLook, courseOf, view } = await import('../../render/track.js');
const { FineTrack } = await import('../../render/finetrack.js');
const { carsOf } = await import('../../render/trains.js');
const { hoseSprites } = await import('../../render/hoses.js');
const { Steam } = await import('../../render/steam.js');
const { mendOf, HITS, MORE } = await import('../../render/mending.js');
const { HIT } = await import('../../models/life/crew.js');
const { MEASURE } = await import('../../render/track.js');

const NEW = ['sleepers', 'rails', 'brakes', 'firing', 'crew'], run = (w, n, f = () => false) => { let i = 0; for (; i < n && !f(); i++) w.step(); return i; };
function flat(steps = '70S', have = []) {
  const m = new TileMap(128, 64); m.heights.fill(4); m.sites = { villages: [], industries: [] }; const w = new World('up', { map: m }); w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 900, iron: 900, coal: 900 });
  layPath(w.track, { x: 10, y: 20, side: 2, h: 0, z: 16 }, steps); for (const k of have) w.upgrades.give(k); return { w, m };
}
/** A line with a depot and two stations, and a train that goes between them. */
function line(have = [], loco = 'mixed') {
  const { w } = flat('90S', have), a = w.stations.add(20, 20, 5), b = w.stations.add(84, 20, 5), d = w.stations.addDepot(10, 20), tr = w.trains.buy(d.id, loco, ['coach', 'coach']); w.orders.set(tr, [{ id: a.id }, { id: b.id }]); tr.hold = false; return { w, tr, a, b };
}

test('each opens with a goal of its stage, at most two at once, and the news says which', () => {
  for (const g of GOAL_LIST) assert.ok(opensOf(g).filter(k => NEW.includes(k)).length <= 2);
  const { w } = flat(); w.goals.done.clear(); for (const k of NEW) assert.ok(w.upgrades.locked(k), k);
  w.industries.wood = 200; run(w, 10); assert.ok(!w.upgrades.locked('sleepers')); w.goals.brought(200, 'iron'); run(w, 10); assert.ok(!w.upgrades.locked('rails') && !w.upgrades.locked('brakes') && w.upgrades.locked('firing'), 'ore is not coal');
  w.goals.brought(200, 'coal'); w.office.mended = 100; run(w, 10); for (const k of NEW) assert.ok(!w.upgrades.locked(k), k);
  assert.match(goalText('ore', w), /New in the Store: steel rails and stronger brakes\./); assert.match(goalsHtml(w), /Opens steel rails and stronger brakes/); for (const g of GOAL_LIST) assert.ok(goalText(g.id, w).length < 130, goalText(g.id, w));
});

test('bought, undone and saved, like the others', () => {
  const { w } = flat(); for (const g of GOAL_LIST) w.goals.done.add(g.id);
  for (const k of NEW) {
    const cash = w.money.cash, have = { ...w.stores.have }, u = GOALS.upgrades[k], was = ['wear', 'brake', 'burn', 'mend'].map(f => w.upgrades[f]); assert.equal(w.builder.upgrades(k), null); assert.equal(w.money.cash, cash - u.price); for (const g in u.bill || {}) assert.equal(w.stores.have[g], have[g] - u.bill[g]);
    assert.equal(w.builder.undo(), 'upgrade'); assert.ok(!w.upgrades.has(k)); assert.equal(w.money.cash, cash); assert.deepEqual(w.stores.have, have); assert.deepEqual(['wear', 'brake', 'burn', 'mend'].map(f => w.upgrades[f]), was); assert.equal(w.builder.upgrades(k), null);
  }
  const { m } = flat(), v = World.fromSave(JSON.parse(JSON.stringify(w.toSave())), m); assert.deepEqual(v.upgrades.export(), w.upgrades.export()); assert.equal(v.hash(), w.hash());
  assert.equal(v.track.made, MADE.sleepers | MADE.rails); assert.ok(Math.abs(v.upgrades.wear - 0.75 * 0.65) < 1e-9); assert.deepEqual([v.upgrades.brake, v.upgrades.burn, v.upgrades.mend], [1.25, 0.8, 2]);
});

test('a game from before them: what it has reached counts, without a reward', () => {
  const { w } = flat(); w.industries.wood = 300; w.goals.brought(250, 'iron'); w.office.mended = 120; const s = JSON.parse(JSON.stringify(w.toSave())); s.v = 42; const { m } = flat(), v = World.fromSave(s, m);
  for (const id of ['bulk', 'ore', 'mended']) assert.ok(v.goals.has(id), id); assert.ok(!v.goals.has('coal')); run(v, 20); assert.equal(v.money.total.rewards, 0); assert.equal(v.news.list.length, 0);
});

test('sleepers and rails: the same trains wear the track less, and it looks it', () => {
  const worn = have => { const { w } = line(have); run(w, 6000); return [...w.wear.tonnes.values()].reduce((a, b) => a + b, 0); }, plain = worn([]);
  assert.ok(Math.abs(worn(['sleepers']) / plain - 0.75) < 0.01); assert.ok(Math.abs(worn(['sleepers', 'rails']) / plain - 0.75 * 0.65) < 0.01);
  const lum = c => (c & 255) + (c >> 8 & 255) + (c >> 16 & 255), sum = r => r.reduce((n, c) => n + lum(c), 0);
  for (let s = 0; s < 4; s++) { assert.ok(sum(trackLook(s, 1).sleeper) < sum(trackLook(s).sleeper) * 0.75, 'darker sleepers'); assert.ok(sum(trackLook(s, 2).rail) > sum(trackLook(s).rail) * (s < 3 ? 1.12 : 1.05), 'brighter rails'); assert.deepEqual(trackLook(s, 1).rail, trackLook(s).rail); }
  // the track that lies there already is drawn again, at every zoom, and again when it is undone
  const { w, m } = flat(), fine = new FineTrack(m), key = () => fine.piecesIn(0, 0).concat(fine.piecesIn(1, 1)).map(e => e.key).join(' '), was = key(); let n = 0; m.onChange(() => n++);
  w.upgrades.give('rails'); assert.ok(n > 0 && n < 12, `${n} parts of the map`); const now = key(); assert.notEqual(now, was); const v = view({ track: w.track.area(16, 16, 16, 2), x0: 16, y0: 16 }); assert.equal(courseOf(v, 20, 20, 0).made, MADE.rails);
  w.upgrades.drop('rails'); assert.equal(key(), was); n = 0; w.upgrades.give('firing'); assert.equal(n, 0, 'the others leave the land alone');
});

test('stronger brakes: a train brakes later, stops at the same place and is there sooner', () => {
  const go = have => { const { w, tr, b } = line(have), v = []; run(w, 9000, () => { v.push([tr.path.at(-1).x + tr.d, tr.v]); return tr.station === b.id && tr.v === 0; }); const top = Math.max(...v.map(q => q[1])), last = v.findLastIndex(q => q[1] > top - 0.01); return { n: v.length, at: v.at(-1)[0], from: v[last][0] }; };
  const a = go([]), b = go(['brakes']); assert.ok(Math.abs(a.at - b.at) < 0.02, `${a.at} ${b.at}`); assert.ok(b.n < a.n, `${b.n} against ${a.n} steps`); const [s, t] = [a.at - a.from, b.at - b.from]; assert.ok(t < s * 0.87 && t > s * 0.7, `it brakes over ${t} instead of ${s} tiles`);
});

for (const signals of ['path', 'block']) test(`bought and given back while many trains run (${signals} signals): none runs into another or past a red one`, () => {
  const W = 224, H = 128; let red = 0, past = 0;
  for (const seed of [10, 5, 1]) { const w = flatWorld(`b${seed}`, W, H), net = bigNetwork(w, seed, { W, H, signals });
  for (let i = 0; i < 7000; i++) {
    if (i % 60 === 0 && w.trains.list.size < 16) net.add(); if (i % 90 === 75) { if (w.upgrades.has('brakes')) w.upgrades.drop('brakes'); else w.upgrades.give('brakes'); }
    const had = new Map([...w.trains.list.values()].map(t => [t.id, t.path.at(-1)])); w.step();
    for (const t of w.trains.list.values()) {
      const q = had.get(t.id), k = t.path.lastIndexOf(q), n = k >= 0 && t.path[k + 1]; if (!q || !n || !(t.lastMove > 0)) continue; const g = w.signals.frontOf(q) && w.signals.at(q); if (!g) continue;
      past++; if (w.claims.owner(n, t.id) || (g.kind === 'block' && w.signals.taken(n, t.id))) red++;
    }
    if (i % 20 === 0) assert.deepEqual(touching(w), [], `step ${i}`);
  } }
  assert.ok(past > 100, `${past} signals passed`); assert.equal(red, 0);
});

test('better firing: a fifth less coal and water for the same work, thinner smoke', () => {
  const used = have => { const { w, tr } = line(have), c = tr.coal, a = tr.water; run(w, 700); return [c - tr.coal, a - tr.water]; }, a = used([]), b = used(['firing']); assert.ok(a[0] > 0); for (const i of [0, 1]) assert.ok(Math.abs(b[i] / a[i] - 0.8) < 0.01, `${b[i] / a[i]}`);
  const smoke = have => { const { w, tr } = line(have), s = new Steam(), cam = { W: 800, H: 600, vis: 1, x: 0, y: 0 }, ctx = { beginPath() {}, arc() {}, fill() {}, fillRect() {} }; run(w, 300, () => tr.v > 8); let n = 0; for (let i = 0; i < 400; i++) { s.draw(ctx, w, cam, 0.05, t => carsOf(w, t)); n += s.parts.filter(p => p.kind === 'smoke').reduce((q, p) => q + p.r, 0); } return n; };
  const q = smoke(['firing']) / smoke([]); assert.ok(q > 0.15 && q < 0.6, `${q}`);
});

test('a second repair crew: twice as fast, four people, each at a rail and none in another\'s way', () => {
  const mend = have => {
    const { w } = flat('70S', have), d = w.stations.addDepot(10, 20), tr = w.trains.buy(d.id, 'crane', []), K = x => w.trains.key(x, 20, 0); for (let x = 30; x < 36; x++) { w.wear.set(K(x), TRACK.life * 0.9); w.repair.add(tr, K(x)); } tr.hold = false;
    let steps = 0, most = 0, near = 99, was = null, hits = [0, 0, 0, 0], jump = 0;
    run(w, 9000, () => {
      if (tr.mending > 0) steps++;
      for (const al of [0.25, 0.5, 0.75, 1]) {
        const cars = carsOf(w, tr, (1 - al) * tr.lastMove), m = mendOf(w, tr, al, cars); most = Math.max(most, m.men.length); const c = m.place && [-Math.sin(m.place.th), Math.cos(m.place.th)];
        for (let i = 0; i < m.men.length; i++) {
          for (let j = 0; j < i; j++) if (m.t !== null && m.t < 0.7) near = Math.min(near, Math.hypot(m.men[i].X - m.men[j].X, m.men[i].Y - m.men[j].Y));
          const p = m.men[i]; if (was) jump = Math.max(jump, Math.hypot(p.X - was[i].X, p.Y - was[i].Y));
          if (p.pose === 'swing0') { hits[i]++; const x = p.X + Math.cos(p.th) * HIT - m.place.X, y = p.Y + Math.sin(p.th) * HIT - m.place.Y; assert.ok(Math.abs(Math.abs(x * c[0] + y * c[1]) - MEASURE.GAUGE) < 0.5, `man ${i} strikes a rail`); }
        }
        was = m.men.map(p => ({ X: p.X, Y: p.Y }));
      }
      return !tr.job.size;
    }); assert.equal(tr.job.size, 0); run(w, 5); return { steps, most, near, hits, jump, iron: w.stores.have.iron };
  }, a = mend([]), b = mend(['crew']);
  assert.ok(Math.abs(b.steps / a.steps - 0.5) < 0.05, `${b.steps} against ${a.steps}`); assert.equal(a.most, 2); assert.equal(b.most, 4); assert.ok(b.near > 2.5, `${b.near} apart`); assert.ok(b.hits.every(n => n > 0), `${b.hits}`); assert.ok(b.jump < 8, `${b.jump}`);
  assert.ok(Math.abs(a.iron - b.iron) < 1e-6, 'and takes the same iron'); assert.ok(MORE.length > HITS.length && STOCK.locos.crane);
});

test('hoses: one between every two cars, one at each end, and nothing without the brakes', () => {
  const { w, tr } = line(['brakes']), out = []; const cars = carsOf(w, tr); hoseSprites(cars, out); assert.equal(out.length, cars.length + 1);
  const S = 2, f = { W: 300, H: 200, FB: new Uint32Array(60000), FD: new Float32Array(60000).fill(-Infinity) }; out[1].live(f, 150, 100, 0, S); const n = f.FB.filter(Boolean).length; assert.ok(n > 8 && n < 200, `${n} pixels`);
});
