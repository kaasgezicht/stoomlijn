// A train holds the track under it and no more (T0, PLAN §121): the player's save, where the empty tiles behind a train shut a junction; a
// train parked just clear of a join, at both ends of a loop, straight and diagonal, passed by hand and by itself; what the cab is told.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { World } from '../../sim/world.js';
import { unpack } from '../../core/compress.js';
import { MID, otherSide } from '../../sim/track/bits.js';
import { plen, nextPiece, held } from '../../sim/rail/path.js';
import { visitAll } from '../../sim/rail/allstops.js';
import { flatWorld, lay, randomLayout, touching } from './layouts.js';

const head = tr => tr.path.at(-1), steps = (w, n, f = () => false) => { let i = 0; for (; i < n && !f(); i++) w.step(); return i; };
/** Points along the middle of a train, where it truly is. */
function body(tr) {
  const out = []; let back = tr.d;
  for (let i = tr.path.length - 1; i >= 0; i--) {
    const q = tr.path[i], L = plen(q), a = MID[q.s], b = MID[otherSide(q.p, q.s)];
    for (let f = 0; f <= 1.001; f += 0.125) { const at = back - f * L; if (at >= -0.01 && at <= tr.len + 0.01) out.push([q.x + a[0] + (b[0] - a[0]) * f, q.y + a[1] + (b[1] - a[1]) * f, q.p >= 6]); }
    if (i) back += plen(tr.path[i - 1]);
  }
  return out;
}
const gap = (a, b) => { let d = 99; for (const p of body(a)) for (const q of body(b)) if (p[2] === q[2]) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1])); return d; };
const CAR = 0.6;                                            // a car's width in tiles

test('the player\'s save: driven by hand, train 1 gets past the rear of train 3', async () => {
  const w = World.fromSave(await unpack(new Uint8Array(fs.readFileSync(new URL('./jams/brake.stoom', import.meta.url))))), tr = w.trains.list.get(1), o = w.trains.list.get(3);
  assert.ok(gap(tr, o) > 1.5, 'there is room'); w.driving.take(tr); let ran = 0, least = 99;
  steps(w, 700, () => { w.driving.set(tr, 'reg', tr.v > 5 ? 0 : 2); ran += tr.lastMove; least = Math.min(least, gap(tr, o)); return false; });
  assert.ok(ran > 60, `it ran ${ran.toFixed(1)} tiles`); assert.ok(least > CAR, `${least} apart`);
});

/** A loop; a train parked on its straight side, its rear `clear` tiles past the join (at either end), and one that comes along the other side. */
function parked(shape, clear, end, byHand) {
  const w = flatWorld('brake', 160, 160); let x0 = 4, y0 = 44;
  if (shape === 'straight') { lay(w, 4, 44, 2, 0, '90S'); lay(w, 40, 44, 2, 0, 'R 3S L 20S L 3S R'); } else { x0 = 30; y0 = 30; lay(w, 30, 30, 2, 0, '10S R 91S L 10S'); const [x, y] = [...w.graph.edges.values()][0].pieces[36]; lay(w, x, y, 2, 1, 'L 2S R 24S R 2S L'); }
  const ends = [...w.graph.nodes.values()].filter(n => n.kind === 'end').map(n => n.ends[0]), D = w.driving; if (end) ends.reverse();
  const [near, far] = ends, da = w.stations.addDepot(near.x, near.y), db = w.stations.addDepot(far.x, far.y), sw = [...w.graph.nodes.values()].filter(n => n.kind === 'switch'), away = (n, e) => Math.hypot(n.x - e.x, n.y - e.y), join = sw.sort((a, b) => away(b, near) - away(a, near))[0];
  // the parked one stands on the straight side, its rear `clear` tiles from the join's own piece, which is still in its path as after running in
  const b = w.trains.buy(db.id, 'tank', ['coach']), out = join.ends.find((e, k) => join.partners[k].length > 1), pt = w.graph.point(out.x, out.y, out.s, out.p), k = pt.ends.findIndex(e => e.x === out.x && e.y === out.y && e.p === out.p);
  const way = pt.partners[k].map(n => pt.ends[n]).find(e => (out.p < 2 ? e.p === out.p : straightOn(out, e))); let q = { x: way.x, y: way.y, p: way.p, s: way.s }; const path = [q]; let far1 = plen(q);
  while (far1 < plen(way) + clear + b.len) { q = nextPiece(w, q); path.push(q); far1 += plen(q); }
  b.path = path; b.d = plen(q) - (far1 - plen(way) - clear - b.len); b.hold = true; w.trains.refreshOcc();
  const a = w.trains.buy(da.id, 'tank', ['coach']); D.take(a); let side = 0, least = 99; const watch = () => { least = Math.min(least, gap(a, b)); };
  steps(w, 4000, () => { const o = D.look(a).sw; if (o && o.at < 12) { side = o.ways.find(q => q.dir)?.dir || side; D.choose(a, side); } D.set(a, 'reg', a.v > 6 ? 0 : 2); watch(); if (!byHand && Math.hypot(head(a).x - join.x, head(a).y - join.y) < 12) return true; return Math.hypot(head(a).x - far.x, head(a).y - far.y) < 4; });
  if (!byHand) { D.give(a); w.stations.add(...(shape === 'straight' ? [end ? 12 : 84, 44] : [far.x + (end ? 5 : -5), far.y]), 4); visitAll(w, a); steps(w, 4000, () => { watch(); return a.station > 0; }); }
  return { w, a, b, least, there: Math.hypot(head(a).x - far.x, head(a).y - far.y) < 12 };
}
/** Does the way go straight on from end `out` onto piece e? On a diagonal the pieces alternate, so by where they lead. */
function straightOn(out, e) { const a = MID[otherSide(out.p, out.s)], m = MID[out.s], b = MID[otherSide(e.p, e.s)], X = [m[0] - a[0], m[1] - a[1]], Y = [e.x + b[0] - out.x - m[0], e.y + b[1] - out.y - m[1]]; return Math.abs(X[0] * Y[1] - X[1] * Y[0]) < 1e-9; }
for (const shape of ['straight', 'diagonal']) for (const end of [0, 1]) for (const byHand of [true, false]) test(`${shape} loop, ${end ? 'far' : 'near'} end, ${byHand ? 'by hand' : 'by itself'}: past a train whose rear is clear of the join`, () => {
  for (const clear of [0.35, 0.6, 1, 1.5, 2]) { const r = parked(shape, clear, end, byHand); assert.ok(r.there, `clear ${clear}: at ${JSON.stringify(head(r.a))}, held by ${r.a.behind}, ${gap(r.a, r.b).toFixed(2)} apart`); assert.ok(r.least > CAR, `clear ${clear}: ${r.least.toFixed(2)} apart`); }
});

/** The facing ends of switches a train's cars are over: keys of world.trains.switches. */
function onto(w, t) { const out = new Set(); for (let i = held(t); i < t.path.length - 1; i++) { const o = t.path[i], pt = w.graph.point(o.x, o.y, otherSide(o.p, o.s), o.p), k = pt.ends.findIndex(e => e.x === o.x && e.y === o.y && e.p === o.p); if (pt.partners[k]?.length > 1) out.add(`${o.x},${o.y},${o.p}`); } return out; }
test('no train comes nearer to another than the 0.3 tiles kept, by true places, in random traffic; no switch moves under a car', () => {
  let looks = 0;
  for (const seed of [2, 5, 9, 14]) {
    const { w, run } = randomLayout(seed, 7, seed % 2 ? 8 : 0), over = new Map();
    run(5000, () => { if (w.tick % 5) return; assert.deepEqual(touching(w), [], `layout ${seed}`); for (const [k, at] of over) if (w.trains.switches.get(k) !== at.to && onto(w, at.tr).has(k)) assert.fail(`layout ${seed}, step ${w.tick}: a switch moved under train ${at.tr.id}`);
      over.clear(); for (const t of w.trains.list.values()) for (const k of onto(w, t)) { over.set(k, { tr: t, to: w.trains.switches.get(k) }); looks++; } const ts = [...w.trains.list.values()]; for (let i = 0; i < ts.length; i++) for (let j = 0; j < i; j++) if (Math.abs(head(ts[i]).x - head(ts[j]).x) + Math.abs(head(ts[i]).y - head(ts[j]).y) < 26) assert.ok(gap(ts[i], ts[j]) > 0.29, `layout ${seed}, step ${w.tick}: ${gap(ts[i], ts[j])}`); });
  }
  assert.ok(looks > 100, `${looks} looks at a train over a switch`);
});

test('the cab: which train is ahead and how far, which ways have a train on them, and that the other way is free once the switch is passed', () => {
  const w = flatWorld('cab'), D = w.driving; lay(w, 4, 44, 2, 0, '90S'); lay(w, 40, 44, 2, 0, 'R 3S L 20S L 3S R'); const da = w.stations.addDepot(4, 44), db = w.stations.addDepot(93, 44);
  const b = w.trains.buy(db.id, 'tank', ['coach']); D.take(b); steps(w, 6000, () => { D.set(b, 'reg', b.v > 2 ? 0 : 1); return head(b).x <= 44; }); D.set(b, 'reg', 0); D.set(b, 'brake', 3); steps(w, 40, () => b.v === 0); D.give(b); b.hold = true;
  const a = w.trains.buy(da.id, 'tank', ['coach']); D.take(a); D.set(a, 'reg', 2); const see = () => D.traffic(a, D.look(a)); steps(w, 3000, () => D.look(a).sw?.at < 6); let t = see();
  assert.equal(t.ahead.id, b.id); assert.ok(t.ahead.stands); assert.ok(Math.abs(t.ahead.at - (head(b).x - head(a).x - a.d)) < 1.1, `${t.ahead.at}`); assert.equal(t.ways.get(0), b.id, 'a train straight on'); assert.equal(t.ways.get(D.look(a).sw.ways.find(o => o.dir).dir), 0, 'the other way is free'); assert.equal(t.back, false, 'it can still choose');
  D.set(a, 'reg', 4); steps(w, 3000, () => a.v === 0 && head(a).x > 41); t = see(); assert.equal(t.ahead.id, b.id); assert.ok(t.ahead.at < 0.5); assert.equal(D.look(a).sw, null); assert.equal(t.back, head(a).x - 40 < a.len, 'over the switch, and the other way is free');
  assert.ok(t.back); const o = w.trains.buy(da.id, 'tank', []); assert.ok(o.id); o.path = [{ x: 50, y: Math.max(...[...w.graph.at.keys()].map(k => Math.floor(k / 12 / w.map.w))), p: 0, s: 2 }]; o.d = 0.5; o.hold = true; w.trains.refreshOcc(); assert.equal(see().back, false, 'not when a train stands there too');
});
