// The Route tool joins the track there is (N2, PLAN §102): on it and up to three tiles beside it, at the start and at the end; an open end
// first; back to its own line as a loop trains can use; and what can't join says why.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { holds } from './railsurvey.js';
import { field, RailPlayer } from './railplayer.js';
import { trackBy, routeTo, routeFrom, RouteJob } from '../../sim/build/routejoin.js';
import { layPath } from '../../sim/track/lay.js';
import { T } from '../../ui/strings.js';

holds('ends', JSON.parse(readFileSync(new URL('./railrecord.json', import.meta.url))).ends);
const line = (w, x, y, n) => layPath(w.track, { x, y, side: 2, h: 0, z: 32 }, `${n}S`);

test('which track a tap means: itself, an open end near by, else the nearest; none further off or with Join track off', () => {
  const w = field(); line(w, 20, 30, 20);
  assert.deepEqual([trackBy(w, 30, 30).x, trackBy(w, 30, 30).end], [30, null]); assert.deepEqual([trackBy(w, 30, 33).x, trackBy(w, 30, 33).y], [30, 30]); assert.equal(trackBy(w, 30, 34), null);
  assert.ok(trackBy(w, 41, 32).end, 'the open end'); assert.ok(trackBy(w, 38, 31).end, 'the end rather than the line beside'); assert.equal(trackBy(w, 38, 30).end, null, 'a tile tapped is that tile');
  assert.deepEqual(routeTo(w, 30, 32, { x: 1, y: 1 }, false).track, false); assert.deepEqual(routeFrom(w, 30, 32, false), { x: 30, y: 32, ground: true }); assert.ok(routeFrom(w, 30, 32).line);
});

test('a tap at an open end goes on from that end: no switch', () => {
  const w = field(); line(w, 30, 30, 14); const p = new RailPlayer(w), r = p.route([10, 14], [29, 32]); assert.equal(r.state, 'ok'); assert.ok(r.joined); p.build(); assert.equal([...w.graph.nodes.values()].filter(n => n.kind === 'switch').length, 0); assert.equal(p.rings().length, 2);
});

test('back to its own line: one switch, and the way out of the loop is back along the line', () => {
  for (const back of [5, 9, 14]) for (const side of [-2, 0, 2]) {
    const w = field(); line(w, 10, 30, 26); const p = new RailPlayer(w), r = p.route([36, 30], [35 - back, 30 + side]); assert.equal(r.state, 'ok', r.says); p.build();
    const nodes = [...w.graph.nodes.values()], sw = nodes.filter(n => n.kind === 'switch'); assert.equal(sw.length, 1); assert.equal(p.rings().length, 1);
    const s = sw[0], stem = [...w.graph.edges.values()].find(e => !e.loop && (e.a === s.id || e.b === s.id) && e.a !== e.b); assert.ok(stem, 'the line back');
    assert.ok([...w.graph.edges.values()].some(e => e.a === s.id && e.b === s.id), 'and round');
    const h = s.ends.map(e => e.x < s.x ? 'w' : 'e'); assert.equal(h.filter(q => q === 'w').length, 1, 'both ways of the loop start on the far side of the switch: no endless ring');
  }
});

test('where nothing can join, it ends beside the line and says so with a reason', () => {
  const wall = (x, y) => Math.abs(y - 30) <= 2 && y !== 30, w = field(() => 8, (x, y) => wall(x, y) && x > 4 && x < 59); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (wall(x, y)) w.map.flags[y * 64 + x] = 0x8000;
  layPath(w.track, { x: 1, y: 30, side: 2, h: 0, z: 32 }, '62S'); const p = new RailPlayer(w), r = p.route([30, 10], [30, 29]);
  if (r.state === 'ok' && r.joined) assert.fail('no way through houses'); assert.ok(r.apart || r.state === 'red'); assert.ok(T.build.ends.apart && (r.apart === 'route-none' || T.build.reasons[r.apart || r.codes[0]]), r.apart);
  assert.equal(new RouteJob(w, { x: 1, y: 1, ground: true }, [{ x: 900, y: 1, track: false }]).error, 'route-far');
});
