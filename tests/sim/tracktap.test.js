// A tap on track shows its wear (S1, PLAN §118.6): which piece a tap means, last in line after all else; its numbers; the stretch and who mends it.
import { oldTrain } from './oldworks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, lay } from './layouts.js';
import { wander } from './wander.js';
import { Camera } from '../../render/camera.js';
import { toScreen } from '../../render/ghost.js';
import { pieceLine } from '../../render/wearline.js';
import { signalSpots } from '../../render/signals.js';
import { carsOf } from '../../render/trains.js';
import { thingAt, FINGER, MOUSE } from '../../ui/worldtap.js';
import { toLine } from '../../ui/signalpick.js';
import { trackPanel, sendMender } from '../../ui/trackpanel.js';
import { stretchOf, wearHere, mendStretch } from '../../sim/track/stretch.js';
import { Wear } from '../../sim/track/wear.js';
import { SIDE_FOR } from '../../sim/build/pieces.js';
import { TRACK } from '../../sim/data.js';

const ZOOMS = [4, 2, 1, 0.5, 0.25];
function view(w, x, y, vis) { const c = new Camera(w.map); c.resize(900, 700); c.vis = vis; const Z = w.map.corner(x, y) * 8; c.x = (x - y) * 16; c.y = (x + y) * 8 - Z; return c; }
const mid = (w, c, k) => { const [a, b] = pieceLine(w, c, k); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }, near = (w, x, y, r = 12) => [...w.graph.pieceEdge.keys()].filter(k => { const [a, b] = Wear.piece(w, k); return Math.hypot(a - x, b - y) < r; });
// where two pieces share a tile (a switch, a crossing: there their middles are one point): the spot on this one that is furthest from the others
const own = (w, c, k, ks) => { const [a, b] = pieceLine(w, c, k), rest = ks.filter(q => q !== k && Math.floor(q / 12) === Math.floor(k / 12)).map(q => pieceLine(w, c, q)); return [0.15, 0.3, 0.5, 0.7, 0.85].map(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]).map(p => [p, Math.min(...rest.map(l => toLine(...p, ...l)))]).sort((p, q) => q[1] - p[1])[0][0]; };
const rich = w => { w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 }); return w; };

test('the middle of every piece means that piece: all directions, at switches and crossings, at each zoom, for a finger and a mouse; land beside it means land', () => {
  let n = 0;
  for (const h of [0, 1, 2, 3]) {
    const w = rich(wander(flatWorld(`tt${h}`))); lay(w, 60, 40, SIDE_FOR[h], h, '20S'); if (h === 0) { lay(w, 68, 40, 2, 0, 'R 4S L 6S'); lay(w, 72, 34, 3, 2, '14S'); }
    const ks = near(w, 68, 44, 14), seen = new Map(); for (const k of ks) { const t = Math.floor(k / 12); seen.set(t, (seen.get(t) || 0) + 1); } assert.ok(ks.length > 8);
    for (const vis of ZOOMS) { const c = view(w, 68, 44, vis); for (const k of ks) for (const reach of [FINGER, MOUSE]) { const t = thingAt(w, c, ...(seen.get(Math.floor(k / 12)) > 1 ? own(w, c, k, ks) : mid(w, c, k)), reach); assert.ok(t?.kind === 'track' && t.of === k, `heading ${h}, ${vis}x: piece ${Wear.piece(w, k)} gave ${t?.kind} ${t && Wear.piece(w, t.of)}`); n++; } }
  }
  assert.ok(n > 400, `${n}`);
  const w = wander(flatWorld('land')); lay(w, 40, 44, 2, 0, '24S'); for (const vis of ZOOMS) for (const reach of [FINGER, MOUSE]) { const c = view(w, 50, 44, vis), off = Math.max(reach * 0.9, 11 * vis); for (const s of [-1, 1]) { const [x, y] = mid(w, c, w.trains.key(50, 44, 0)); assert.equal(thingAt(w, c, x - s * off * 0.45, y + s * off, reach), null, `${vis}x: ${off} px beside it`); } }
});

test('on two layers: the bridge where it is over the line, the line where the bridge is not; what a tunnel hides has no tap', () => {
  const w = rich(wander(flatWorld('two'))); lay(w, 60, 30, 3, 2, '30S'); const z = w.map.corner(60, 44) * 4, under = near(w, 60, 44, 12);
  const add = kind => w.track.addSpan({ kind, type: kind === 'tunnel' ? 'tunnel' : 'girder', x: 57, y: 44, side: 2, h: 0, n: 7, z: kind === 'tunnel' ? z - 8 : z + 24, g: 0 });
  let s = add('bridge'); assert.ok(!s?.why && w.track.spans.size === 1, JSON.stringify(s)); const deck = [57, 58, 59, 60, 61, 62, 63].map(x => w.trains.key(x, 44, 6));
  for (const vis of ZOOMS) { const c = view(w, 60, 44, vis); for (const k of deck) assert.equal(thingAt(w, c, ...mid(w, c, k), FINGER)?.of, k, `the deck, ${vis}x`); const clear = under.filter(k => { const p = mid(w, c, k); return deck.every(d => Math.hypot(...mid(w, c, d).map((v, i) => v - p[i])) > 20 * vis); }); assert.ok(clear.length > 3, `${clear.length} of ${under.length}`); for (const k of clear) assert.equal(thingAt(w, c, ...mid(w, c, k), FINGER)?.of, k, `the line, ${vis}x`); }
  w.track.removeSpan([...w.track.spans.keys()][0]); s = add('tunnel'); assert.equal(w.track.spans.size, 1, JSON.stringify(s)); const c = view(w, 60, 44, 1); for (const k of deck) assert.notEqual(thingAt(w, c, ...mid(w, c, k), FINGER)?.of, k);
});

test('last in line: a signal, a train and a station on the track go first', () => {
  const w = rich(wander(flatWorld('last'))); lay(w, 40, 44, 2, 0, '30S'); const d = w.stations.addDepot(40, 44), s = w.stations.add(58, 44, 4); assert.ok(s.id, s.why); w.signals.add(50, 44, 0, 0, 'block');
  const tr = w.trains.buy(d.id, 'tank', ['coach']); for (let i = 0; i < 900 && tr.path.at(-1).x < 47; i++) w.step(); tr.v = 0;
  for (const vis of [2, 1, 0.5]) { const c = view(w, 52, 44, vis), at = p => thingAt(w, c, ...p, MOUSE)?.kind; const q = carsOf(w, tr)[0]; assert.equal(at(toScreen(c, q.X, q.Y, q.Z + 3)), 'train'); assert.equal(at(signalSpots(w, c)[0].lamp), 'signal'); assert.equal(at(mid(w, c, w.trains.key(59, 44, 0))), 'station'); assert.equal(at(mid(w, c, w.trains.key(54, 44, 0))), 'track'); }
});

test('the stretch runs to the next switch, station or end; the numbers are those of the wear and of the trains', () => {
  const w = rich(wander(flatWorld('st'))); lay(w, 20, 44, 2, 0, '60S'); lay(w, 50, 44, 2, 0, 'R 6S'); const stn = w.stations.tiles(w.stations.add(30, 44, 4)).map(t => t[0]), key = x => w.trains.key(x, 44, 0), xs = k => stretchOf(w, k).map(q => Wear.piece(w, q)[0]);
  assert.deepEqual([xs(key(40))[0], xs(key(40)).at(-1)].sort((a, b) => a - b), [Math.max(...stn) + 1, 49]); assert.deepEqual([Math.min(...xs(key(25))), Math.max(...xs(key(25)))], [20, Math.min(...stn) - 1]); assert.equal(Math.min(...xs(key(60))), 50); assert.deepEqual(stretchOf(w, w.trains.key(5, 5, 0)), []);
  const wear = (x, v) => w.wear.set(key(x), TRACK.life * v), kmh = k => { const [x, y, p] = Wear.piece(w, k), v = w.trains.trackLimit({ x, y, p }) * 3.6; return v === Infinity ? 0 : Math.round(v); };
  let q = wearHere(w, key(40)); assert.deepEqual([q.wear, q.kmh, q.slow, q.mend.length, q.iron], [0, 0, false, 0, 0]); assert.deepEqual(q.next, { from: TRACK.from[0], kmh: TRACK.kmh[0] });
  for (const v of [0.3, 0.49, 0.5, 0.69, 0.7, 0.86, 1]) { wear(40, v); q = wearHere(w, key(40)); assert.equal(q.kmh, kmh(key(40)), `${v}`); assert.equal(q.slow, w.wear.limit(key(40)) < Infinity); if (q.next) { assert.ok(q.next.from > v && q.next.kmh < (q.kmh || 999)); wear(40, q.next.from); assert.ok(Math.abs(w.wear.limit(key(40)) * 3.6 - q.next.kmh) < 1e-6, 'just as it says'); } else assert.ok(v >= TRACK.from[2]); }
  wear(40, 0.4); wear(45, 0.9); wear(55, 1); q = wearHere(w, key(40)); assert.equal(q.worst.key, key(45), 'the worst of this stretch, not of the next'); assert.equal(q.worst.kmh, TRACK.kmh[2]); assert.equal(q.mend.length, 2); assert.ok(Math.abs(q.iron - w.repair.iron(key(40)) - w.repair.iron(key(45))) < 1e-9);
  // a bend is slower than light wear: then wear is not what slows
  const r = rich(wander(flatWorld('bend'))); lay(r, 40, 44, 2, 0, '6S R R 6S'); const bend = [...r.graph.pieceEdge.keys()].find(k => r.graph.at.get(k).e.vmax < 100); q = wearHere(r, bend); assert.ok(q.kmh > 0 && !q.slow); assert.match(trackPanel(r, bend).html, /a bend/);
  assert.equal(trackPanel(w, w.trains.key(5, 5, 0)), null, 'no such track: no panel');
});

test('the button sends the nearest free repair train to mend the stretch, all of it; without one there is no button', () => {
  const w = rich(wander(flatWorld('mend'))); lay(w, 20, 44, 2, 0, '60S'); const [s1, s2] = [44, 70].map(x => w.stations.tiles(w.stations.add(x, 44, 4)).map(t => t[0])), first = Math.max(...s1) + 1, len = Math.min(...s2) - first; const d = w.stations.addDepot(20, 44), e = w.stations.addDepot(79, 44), key = x => w.trains.key(x, 44, 0); for (let x = 25; x < 75; x++) w.wear.set(key(x), TRACK.life * 0.6);
  assert.ok(!/mendTrack/.test(trackPanel(w, key(60)).html)); assert.equal(mendStretch(w, stretchOf(w, key(60))).why, 'train'); const plain = w.trains.buy(d.id, 'tank', ['coach']); w.trains.sell(plain.id); assert.ok(!/mendTrack/.test(trackPanel(w, key(60)).html));
  const a = oldTrain(w, d.id, 'tank', ['works']), b = oldTrain(w, e.id, 'tank', ['works']); a.hold = b.hold = true; assert.match(trackPanel(w, key(60)).html, /mendTrack/);
  assert.match(sendMender(w, key(60)), new RegExp(`Train ${b.name} goes to mend ${len} pieces`)); assert.deepEqual([...b.job.keys()].map(k => Wear.piece(w, k)[0]).sort((p, q) => p - q), Array.from({ length: len }, (_, i) => first + i), 'this stretch and no more'); assert.equal(a.job.size, 0);
  const html = trackPanel(w, key(60)).html; assert.match(html, new RegExp(`Train ${b.name} is to mend it`)); assert.match(html, /mendTrack"[^>]* disabled/); assert.equal(sendMender(w, key(60)), 'Nothing to mend here.');
  assert.match(sendMender(w, key(28)), new RegExp(`Train ${a.name} `), 'the free one, not the one at work'); const iron = w.stores.have.iron, need = w.repair.need(b); for (let i = 0; i < 20000 && b.job.size; i++) w.step(); assert.equal(b.job.size, 0, 'done'); assert.equal(wearHere(w, key(60)).mend.filter(k => w.wear.stage(k)).length, 0); assert.ok(iron - w.stores.have.iron >= need - 1e-6);
});
