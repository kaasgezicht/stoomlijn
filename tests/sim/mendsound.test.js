// What a repair is heard and seen to do besides the lift (S3b, PLAN §118.9): one blow of a hammer for every stroke, in time, at any speed below 4x; the crane's
// rattle; both under the trains' volume; sparks at the blows, dust while the track turns new.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../../sim/world.js';
import { TileMap } from '../../sim/map.js';
import { TRACK } from '../../sim/data.js';
import { layPath } from '../../sim/track/lay.js';
import { nextPiece } from '../../sim/rail/path.js';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { scapeOf } = await import('../../core/soundscape.js');
const { Ambience } = await import('../../core/ambience.js');
const { sourceOf, SOURCES } = await import('../../core/mixer.js');
const { Steam } = await import('../../render/steam.js');
const { HITS, pieceTime } = await import('../../render/mending.js');
const { carsOf } = await import('../../render/trains.js');

/** A repair engine at the first step of a piece. */
function site() {
  const m = new TileMap(96, 96); m.heights.fill(4); m.sites = { villages: [], industries: [] }; const w = new World('blow', { map: m }); w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
  layPath(w.track, { x: 20, y: 20, side: 2, h: 0, z: 16 }, '40S'); const d = w.stations.addDepot(20, 20), tr = w.trains.buy(d.id, 'crane', []); let q = tr.path.at(-1); for (let i = 0; i < 14; i++) q = nextPiece(w, q);
  for (let i = 0; i < 2; i++, q = nextPiece(w, q)) { const k = w.claims.key(q); w.wear.set(k, TRACK.life * 0.9); assert.ok(w.repair.add(tr, k)); } for (let i = 0; i < 4000 && tr.mending !== 1; i++) w.step(); assert.equal(tr.mending, 1);
  const cam = { x: 14 * 16, y: (34 + 20) * 8 - 32, vis: 2, W: 900, H: 700 }; return { w, tr, cam };
}
/** One piece from start to end, looked at `per` times a step's length: when each blow is heard, in parts of the piece. */
function listen(speed, every) {
  const { w, tr, cam } = site(), heard = [], loops = new Set(), left = tr.job.size; let prev = null, clock = 0, last = -1;
  while (tr.job.size === left && clock < 60) {
    const s = scapeOf(w, { cam, hour: 12, stage: 8, herd: [], speed, paused: !speed }, prev), t = tr.mending / (TRACK.repair.steps - 1); prev = s; for (const n of s.now) if (n.name === 'spike') heard.push(t + (n.after || 0) * speed / pieceTime()); for (const k in s.loops) loops.add(k);
    clock += every; for (let i = Math.floor(clock * 10 * speed); last < i; last++) w.step(); if (!speed && clock > 3) break;
  }
  return { heard, loops };
}
const near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.05);

test('a blow is heard for every stroke, once and in time, however fast the game goes; nothing in a pause or at 4x', () => {
  const want = HITS.map(h => h[0]).sort((a, b) => a - b);
  for (const speed of [1, 2]) { const { heard, loops } = listen(speed, 0.25); assert.ok(near(heard.sort((a, b) => a - b), want), `${speed}x: ${heard.map(v => v.toFixed(2))} for ${want}`); assert.ok(loops.has('derrick')); }
  for (const speed of [0, 4]) { const { heard, loops } = listen(speed, 0.25); assert.equal(heard.length, 0); assert.ok(!loops.has('derrick'), `${speed}x`); }
});

test('nobody hammers without iron, and far off nothing is heard', () => {
  const { w, tr, cam } = site(); while (tr.mending < 2) w.step(); const v = { cam, hour: 12, stage: 8, herd: [], speed: 1 }; w.stores.have.iron = 0; assert.equal(scapeOf(w, v).now.filter(n => n.name === 'spike').length, 0); assert.ok(!scapeOf(w, v).loops.derrick);
  w.stores.have.iron = 100; assert.ok(scapeOf(w, v).loops.derrick); assert.ok(!scapeOf(w, { ...v, cam: { ...cam, x: cam.x + 4000 } }).loops.derrick);
});

test('both have a slider of their own and come under the volume of the trains, also with the surroundings off', () => {
  assert.equal(sourceOf('spike'), 'mending'); assert.equal(sourceOf('derrick'), 'mending'); assert.ok(SOURCES.mending.try.length);
  const s = { volWorld: 0, volTrains: 100 }, a = Object.assign(Object.create(Ambience.prototype), { s, audio: { buses: { trains: 'trains', world: 'world' } } });
  assert.ok(a.mine('spike') > 0); assert.equal(a.mine('robin'), 0); assert.equal(a.bus('spike'), 'trains'); assert.equal(a.bus('robin'), 'world'); s.volTrains = 0; s.volWorld = 80; assert.equal(a.mine('spike'), 0); assert.ok(a.mine('robin') > 0);
});

test('sparks fly at the blows and only close by; dust hides the change from worn to new', () => {
  for (const vis of [2, 1]) {
    const { w, tr } = site(), st = new Steam(), last = new Map(), at = []; let dust = 0;
    for (const left = tr.job.size; tr.job.size === left; w.step()) st.mended(w, tr, carsOf(w, tr, 0), { vis }, 0.1, p => { if (p.kind === 'spark') at.push(tr.mending / (TRACK.repair.steps - 1)); else if (tr.mending > 24) dust++; }, last);
    if (vis === 1) assert.equal(at.length, 0); else assert.equal(at.length, 6 * HITS.length, 'six for each blow'); assert.ok(dust >= 4, `${dust} puffs`);
  }
});
