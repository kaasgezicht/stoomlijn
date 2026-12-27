// Mending, to be seen (S3b, PLAN §118.9): the pose follows from the simulation alone, the same step the same picture, nothing moves in a pause or while it waits for
// iron; nothing jumps from step to step or from piece to piece; the hook, the rail and the hands meet at every heading, forwards, backwards, in bends and on slopes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { World } from '../../sim/world.js';
import { TRACK } from '../../sim/data.js';
import { layPath } from '../../sim/track/lay.js';
import { SIDE_FOR } from '../../sim/build/pieces.js';
import { oldTrain } from './oldworks.js';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { carsOf } = await import('../../render/trains.js');
const { mendOf, placeOf, TIMES, HITS } = await import('../../render/mending.js');
const { hookAt, REST, RAIL, RACK } = await import('../../models/locos/cranetank.js');
const { MEASURE, courseOf, view } = await import('../../render/track.js');
const { HIT, handsAt, POSES, crewman } = await import('../../models/life/crew.js');
const { LIFE } = await import('../../models/life/index.js');
const { FineTrack, shapeSprite } = await import('../../render/finetrack.js');

const run = (w, n, until = () => false) => { let i = 0; for (; i < n && !until(); i++) w.step(); return i; };
/** A line from (x, y) at heading h, with a repair engine that has worn track to mend from piece `a` of the line on, n pieces of it. */
function setup(steps, { x = 20, y = 20, h = 0, a = 14, n = 4, from = 0, wear = 0.9, back = false } = {}) {
  const m = new TileMap(160, 160); m.heights.fill(4); m.sites = { villages: [], industries: [] }; const w = new World('mend', { map: m }); w.money.cash = 1e7; Object.assign(w.stores.have, { wood: 1e4, iron: 1e4, coal: 1e4 });
  layPath(w.track, { x, y, side: SIDE_FOR[h], h, z: 16 }, steps); const d = w.stations.addDepot(x, y); assert.ok(d.id, d.why); const tr = w.trains.buy(d.id, 'crane', []); assert.ok(tr.id, tr.why);
  // the pieces of the line, in order
  const line = [], C = w.claims; tr.hold = false; let q = tr.path.at(-1); for (const p of w.graph.nodes.values()) if (p.kind === 'end') line.end = p; let nx = q; for (let i = 0; i < 60 && nx; i++) { line.push(nx); nx = next(w, nx); }
  // back: it first mends a piece further on, so that it comes back to these running backwards
  if (back) { const k = C.key(line[a + n + 6]); w.wear.set(k, TRACK.life * 0.5); w.repair.add(tr, k); run(w, 6000, () => !tr.job.size); assert.equal(tr.job.size, 0); }
  const keys = line.slice(a, a + n).map(q => C.key(q)); for (const k of keys) w.wear.set(k, TRACK.life * wear); const job = () => { for (const k of keys) assert.ok(w.repair.add(tr, k)); }; if (!from) job();
  return { w, tr, d, line, keys, job };
}
const { nextPiece } = await import('../../sim/rail/path.js'); const next = (w, q) => nextPiece(w, q);
const mend = (w, tr, al = 1) => { const cars = carsOf(w, tr, (1 - al) * tr.lastMove); return { ...mendOf(w, tr, al, cars), loco: cars.find(c => c.loco) }; };
const hook = m => { const h = hookAt(m.pose), a = m.loco.th + m.pose.turn; return [m.loco.X + Math.cos(a) * h.x, m.loco.Y + Math.sin(a) * h.x, m.loco.Z + h.z]; };
const off = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), man = p => [p.X, p.Y, p.Z];
const LINES = { straight: ['50S', {}], bend: ['12S R 5S L 12S', { a: 10, n: 9 }], slope: ['12S 6S+ 12S', { a: 9, n: 8 }], steep: ['12S 5S-- 12S', { a: 9, n: 8 }] };

test('the same step gives the same picture; it stands still in a pause and while it waits for iron, the men on their shovels', () => {
  const { w, tr } = setup('50S'); run(w, 3000, () => tr.mending === 12); const strip = m => JSON.stringify(m), a = strip(mend(w, tr, 0.4)); assert.equal(strip(mend(w, tr, 0.4)), a); assert.equal(JSON.stringify(w.save?.() ?? '').includes('pose'), false);
  const b = mend(w, tr, 1); w.stores.have.iron = 0; w.step(); const c = mend(w, tr, 0.2), e = mend(w, tr, 0.9); assert.deepEqual(c.pose, e.pose); assert.deepEqual(c.pose, b.pose, 'nothing moves'); assert.ok(c.short && c.men.every(m => m.pose === 'lean'));
  w.stores.have.iron = 100; w.step(); assert.ok(!mend(w, tr, 1).short); let n = 0; run(w, 60, () => (n++, tr.mending === 0)); assert.ok(n < 25, 'and goes on from there');
});

test('nothing jumps: the hook, the rail and the men move on from step to step and from piece to piece', () => {
  for (const h of [0, 1, 3, 6]) for (const back of [false, true]) for (const [name, [steps, o]] of Object.entries(LINES)) {
    if (h % 2 && name !== 'straight') continue; const { w, tr } = setup(steps, { ...o, h, x: 80, y: 80, back }); let was = null, pieces = 0, seen = 0, way = null;
    run(w, 6000, () => {
      for (const al of [0.25, 0.5, 0.75, 1]) {
        const m = mend(w, tr, al), H = hook(m); if (was) {
          assert.ok(off(H, was.H) < 14, `${back ? 'back ' : ''}${name} ${h}: the hook ${off(H, was.H).toFixed(1)} at ${m.t}, ${was.t}`);
          m.men.forEach((p, i) => { const d = Math.hypot(p.X - was.men[i].X, p.Y - was.men[i].Y); assert.ok(d < 5.5, `${back ? 'back ' : ''}${name} ${h}: man ${i} ${d.toFixed(1)} from t ${was.t} to ${m.t}, ${was.men[i].pose} to ${p.pose}, ${tr.v}`); });
          if (m.rail && was.rail && m.rail.fresh === was.rail.fresh) assert.ok(off(man(m.rail), man(was.rail)) < 14);
        }
        if (m.t !== null) { seen++; way ??= tr.flip; } if (was?.t > 0.9 && m.t === null) pieces++; was = { ...m, H };
      }
      return !tr.job.size && tr.v > 1;
    }); assert.equal(tr.job.size, 0); assert.equal(way, back, 'the way it ran'); assert.ok(pieces >= (o.n || 4) && seen > 100, `${name}: ${pieces} pieces`);
  }
});

test('hook, rail and hands meet, at every heading, in bends and on slopes, forwards and backwards', () => {
  for (let h = 0; h < 8; h++) for (const back of [false, true]) for (const [name, [steps, o]] of Object.entries(LINES)) {
    if (h % 2 && name !== 'straight') continue; const { w, tr } = setup(steps, { ...o, h, x: 80, y: 80, back }), got = { grip: 0, laid: 0, hands: 0, hits: 0, rack: 0 };
    run(w, 6000, () => {
      for (const al of [0.2, 0.4, 0.6, 0.8, 1]) {
        const m = mend(w, tr, al); if (m.t === null || m.hand) continue; const H = hook(m), s = m.place, c = s.side * MEASURE.GAUGE, lies = [s.X - Math.sin(s.th) * c, s.Y + Math.cos(s.th) * c, s.Z];
        if (m.rail && m.t < TIMES.laid) { got.grip++; assert.ok(off(H, [m.rail.X, m.rail.Y, m.rail.Z + RAIL.h - 0.3]) < 0.1, `${back ? 'back ' : ''}${name} ${h}: the hook holds the rail (${m.t})`); }
        if (m.t > TIMES.laid && m.rail) { got.laid++; assert.ok(off(man(m.rail), lies) < 0.2, `${back ? 'back ' : ''}${name} ${h}: it lies where the old one lay ${man(m.rail)} ${lies}`); assert.ok(Math.abs(Math.sin(m.rail.th - s.th)) < 1e-6 && Math.abs(m.rail.k * (Math.cos(m.rail.th - s.th)) - s.k) < 1e-6); }
        if (m.rail && Math.abs(m.t - (TIMES.stowed - 0.002)) < 0.004) got.rack++;
        for (const p of m.men) {
          const hx = p.X + Math.cos(p.th) * HIT, hy = p.Y + Math.sin(p.th) * HIT, aside = Math.abs(-(hx - lies[0]) * Math.sin(s.th) + (hy - lies[1]) * Math.cos(s.th));
          if (p.pose === 'swing0') { got.hits++; assert.ok(aside < 0.5, `${back ? 'back ' : ''}${name} ${h}: the hammer strikes the rail (${aside})`); }
          if (/reach/.test(p.pose)) { got.hands++; assert.ok(aside < 0.9 && Math.abs(handsAt(+p.pose.slice(5)) - (m.rail.up + RAIL.h / 2)) < 1.2, `${back ? 'back ' : ''}${name} ${h}: hands on the rail (${aside}, ${p.pose}, ${m.rail.up})`); }
        }
      } return !tr.job.size;
    }); assert.ok(got.grip > 20 && got.laid > 5 && got.hands > 5 && got.hits > 5, `${back ? 'back ' : ''}${name} ${h}: ${JSON.stringify(got)}`);
  }
});

test('the crane keeps the rail clear of the engine, puts it on the rack and takes a new one from the other', () => {
  for (const flip of [false, true]) {
    const { w, tr, job, line } = setup('60S', { from: 1, a: flip ? 8 : 20 }); if (flip) { w.repair.add(tr, w.claims.key(line[30])); w.wear.set(w.claims.key(line[40]), TRACK.life * 0.9); w.repair.add(tr, w.claims.key(line[40])); run(w, 6000, () => !tr.job.size); } job(); run(w, 9000, () => tr.mending > 2); assert.equal(tr.flip, flip, 'the way it runs');
    let old = null, first = null; run(w, 40, () => { for (let al = 0.02; al <= 1; al += 0.02) {
      const m = mend(w, tr, al); if (!m.rail) continue; const c = Math.cos(m.loco.th), s = Math.sin(m.loco.th), dx = m.rail.X - m.loco.X, dy = m.rail.Y - m.loco.Y, x = dx * c + dy * s, y = -dx * s + dy * c, z = m.rail.Z - m.loco.Z;
      if (!m.rail.fresh) old = [x, y, z]; else first ||= [x, y, z];
      // over the engine it hangs above its tanks, and never goes through the chimney or the cab
      const a = m.rail.th - m.loco.th; for (let u = -7.9; u <= 7.9; u += 0.5) { const px = x + Math.cos(a) * u, py = y + Math.sin(a) * u; if (Math.abs(px) < 12 && Math.abs(py) < 4.9) assert.ok(z > 10.8, `${px},${py} at ${z}`); if (Math.hypot(px - 9.8, py) < 1.3 || (px > -12.4 && px < -6.5 && Math.abs(py) < 4.9)) assert.ok(z > 13.4, `${flip}: through the engine at ${px.toFixed(1)},${py.toFixed(1)},${z.toFixed(1)}, t ${m.t}`); }
    } return tr.mending === 0; });
    assert.ok(off(old, RACK.old) < 0.4 && off(first, RACK.fresh) < 0.4, `${old} and ${first}`);
  }
});

test('at rest it stands still; the men ride along, go round when it runs back, and are off the track of others; an old works wagon has its men beside it, no crane', () => {
  const { w, tr } = setup('50S', { a: 25 }); run(w, 200, () => tr.v > 3); let m = mend(w, tr); assert.deepEqual(m.pose, { ...REST, turn: m.pose.turn }); assert.equal(Math.abs(m.pose.turn), 0); assert.equal(m.t, null); assert.equal(m.men.length, 2);
  for (const p of m.men) assert.ok(Math.hypot(p.X - m.loco.X, p.Y - m.loco.Y) < 13 && p.Z > m.loco.Z, 'on the engine');
  const o = setup('50S', { from: 1, a: 20 }), t = oldTrain(o.w, o.d.id, 'mixed', ['coach', 'works']); if (t.why) { o.w.trains.list.delete(o.tr.id); o.w.trains.refreshOcc(); } const old = t.id ? t : oldTrain(o.w, o.d.id, 'mixed', ['coach', 'works']); assert.ok(old.id, old.why);
  for (const k of o.keys) assert.ok(o.w.repair.add(old, k)); run(o.w, 6000, () => old.mending > 12); m = mend(o.w, old); assert.ok(m.hand && !m.rail && m.men.length === 2); assert.ok(m.men.every(p => /swing/.test(p.pose)), m.men.map(p => p.pose).join());
  for (const p of m.men) { const s = m.place, a = Math.abs(-(p.X - s.X) * Math.sin(s.th) + (p.Y - s.Y) * Math.cos(s.th)); assert.ok(a > 5.9, `beside the train (${a})`); }
});

test('every pose of both men is made; the hammer comes down on the rail', () => {
  for (const m of [0, 1]) for (const p of POSES) assert.ok(LIFE[`crew${m}.${p}`].body(2).length > 5, p); assert.ok(HITS.every(([t]) => t < TIMES.grip || t > TIMES.laid));
  const low = Math.min(...crewman(4, 0, 'swing0').filter(p => p.b[0] > HIT - 2).map(p => p.b[2])); assert.ok(Math.abs(low - MEASURE.RAIL_UP) < 0.6, `${low}`);
});

test('the lifted rail leaves its sleepers bare, only there; then the piece turns new, dot by dot, into just what new track looks like', () => {
  const { w, line } = setup('50S'), [q] = line.slice(15), S = 4, W = 90 * S, H = 60 * S, X = q.x * 16, Y = q.y * 16, ox = X - Y - 45, oy = (X + Y) / 2 - 16 - 22, chunks = [[q.x >> 4, q.y >> 4]];
  const pic = list => { const f = { W, H, FB: new Uint32Array(W * H).fill(0xff808080), FD: new Float32Array(W * H).fill(-1e9) }, t = new FineTrack(w.map); for (let i = 0; i < 9 && t.draw(f, S, ox, oy, chunks); i++); if (list) t.mend(f, S, ox, oy, list); return f.FB.slice(); };
  const n = (a, b) => a.reduce((k, v, i) => k + (v !== b[i]), 0), m = { x: q.x, y: q.y, p: q.p, side: 1, bare: true, fade: 0 }, worn = pic(), bare = pic([m]), half = pic([{ ...m, fade: 0.5 }]), all = pic([{ ...m, fade: 1 }]); w.wear.set(w.claims.key(q), 0); const fresh = pic();
  assert.ok(n(worn, bare) > 100 && n(worn, bare) < n(worn, fresh) / 2, `${n(worn, bare)} of ${n(worn, fresh)}`); assert.ok(n(half, all) > 100 && n(half, bare) > 100); assert.ok(n(all, fresh) < 12, `no jump at the end: ${n(all, fresh)} pixels of ${n(worn, fresh)}, where the next piece begins`);
});
