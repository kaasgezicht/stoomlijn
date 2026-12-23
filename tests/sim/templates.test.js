// C6: double track and junction templates (PLAN §4.3, §5.1). A second line beside a first one is
// built with the ordinary tools (also on slopes, over a bridge, through a tunnel). Each template is
// planned on a line, checked, built, and then followed through the track graph: the ways a train
// can go are the ones the layout is for. The graph after building equals one built from scratch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TileMap } from '../../sim/map.js';
import { Track } from '../../sim/track/track.js';
import { TrackGraph } from '../../sim/track/graph.js';
import { Builder } from '../../sim/build/builder.js';
import { planPieces } from '../../sim/build/pieces.js';
import { TEMPLATES, TEMPLATE_NAMES, anchorAt, snapAt, hasSecond, planTemplate, strokeHead } from '../../sim/build/templates.js';
import { piecesOf, headingOut, otherSide, opposite, DX, DY, PIECES } from '../../sim/track/bits.js';

const ROW = 30, X0 = 2, LEN = 56;

/** A map with land from fn(x, y) (corner levels), its track, graph and builder. */
function world(fn = () => 4, size = 64) {
  const map = new TileMap(size, size);
  for (let y = 0; y <= size; y++) for (let x = 0; x <= size; x++) map.heights[y * map.vw + x] = fn(x, y);
  const track = new Track(map); map.track = track;
  return { map, track, graph: new TrackGraph(track), b: new Builder({ map, track }) };
}
/** A level line along +x on row y, LEN long, built through the builder (with its earthworks). */
function line(w, y, z = 16, steps = [[`${LEN}S`]]) {
  const p = planPieces(w.track, { x: X0, y, side: 2, h: 0, z }, steps);
  assert.equal(p.error, null);
  return w.b.build(p.pieces, p.spans);
}

/** Directed piece ends a train can reach from (x, y, p) leaving through side s, following the graph's points. */
function reach(graph, from) {
  const seen = new Set(), key = ([x, y, p, s]) => `${x},${y},${p},${s}`, queue = [from];
  seen.add(key(from));
  while (queue.length) {
    const [x, y, p, s] = queue.shift(), pt = graph.point(x, y, s, p), i = pt.ends.findIndex(e => e.x === x && e.y === y && e.p === p);
    for (const j of i < 0 ? [] : pt.partners[i]) {
      const e = pt.ends[j], st = [e.x, e.y, e.p, otherSide(e.p, e.s)];
      if (!seen.has(key(st))) { seen.add(key(st)); queue.push(st); }
    }
  }
  return seen;
}
/** The last piece before a stroke's end head, leaving it: [x, y, p, side]. */
function endOf(track, head) {
  const out = opposite(head.side), x = head.x - DX[out], y = head.y - DY[out];
  const p = piecesOf(track.bitsAt(x, y)).find(q => PIECES[q].sides.includes(out));
  return [x, y, p, out];
}
// east(y): leaving the line's east end; west(y): starting at its west end, going east
const east = (y, x = X0 + LEN - 1) => [x, y, 0, 0], west = (y, x = X0) => [x, y, 0, 0];
const goes = (graph, from, to) => reach(graph, from).has(to.join(','));

test('a second line beside the first: flat, slopes, cuttings, banks, a bridge, a tunnel', () => {
  const cases = [
    ['flat', () => 4, [[`${LEN}S`]], 16],
    ['climbing', x => 4 + Math.floor(Math.max(0, x - 12) / 4), [['10S'], ['8S+'], [`${LEN - 18}S`]], 16],
    ['across a slope', (x, y) => 2 + Math.floor(y / 2) - 10 + 10, [[`${LEN}S`]], 4 * 17],
    ['through a hill', x => 4 + Math.max(0, 4 - (Math.abs(x - 20) >> 1)), [[`${LEN}S`]], 16],
    ['over a dip', x => Math.max(1, 8 - Math.max(0, 4 - (Math.abs(x - 20) >> 1))), [[`${LEN}S`]], 32],
    ['bridge', x => (x >= 16 && x <= 22 ? 1 : 5), [['13S'], { span: 'bridge', grade: '' }, ['20S']], 20],
    ['tunnel', x => (x >= 15 && x <= 25 ? 12 : 4), [['12S'], { span: 'tunnel', grade: '' }, ['20S']], 16],
  ];
  for (const [name, land, steps, z] of cases) for (const side of [1, -1]) {
    const w = world(land);
    assert.notEqual(line(w, ROW, z, steps).status, 'red', `${name}: the first line`);
    const r = line(w, ROW + side, z, steps);
    assert.notEqual(r.status, 'red', `${name}, ${side > 0 ? 'right' : 'left'}: the second line beside it (${r.reasons.map(q => q.code)})`);
    assert.equal(w.track.spans.size, steps.filter(s => s.span).length * 2, `${name}: a bridge or tunnel each`);
  }
});

test('anchors: plain, straight track, along the grid or diagonal, also on a slope', () => {
  const w = world();
  line(w, ROW);
  assert.deepEqual(anchorAt(w.track, 10, ROW, 0), { x: 10, y: ROW, h: 0, z: 16, g: 0 });
  assert.equal(anchorAt(w.track, 10, ROW, 1).h, 4);
  assert.equal(anchorAt(w.track, 10, ROW + 2, 0), null, 'no track');
  w.track.lay(20, 10, 1, 16, 17);                      // a Y piece on a grade
  assert.deepEqual(anchorAt(w.track, 20, 10), { x: 20, y: 10, h: 2, z: 16, g: 1 }, 'on a slope: its height where it is entered, and its rise');
  assert.deepEqual(anchorAt(w.track, 20, 10, 1), { x: 20, y: 10, h: 6, z: 17, g: -1 });
  w.track.lay(30, 10, 0, 16, 16); w.track.lay(30, 10, 1, 16, 16);
  assert.equal(anchorAt(w.track, 30, 10), null, 'a crossing');
  w.track.lay(40, 10, 2, 16, 16);
  assert.deepEqual(anchorAt(w.track, 40, 10), { x: 40, y: 10, h: 7, side: 2, z: 16, g: 0 }, 'a diagonal half: its heading and the side it is entered by');
  assert.deepEqual(anchorAt(w.track, 40, 10, 1), { x: 40, y: 10, h: 3, side: 3, z: 16, g: 0 });
  w.track.lay(40, 10, 4, 16, 16);                      // the other half: two tracks through one tile, told apart by where the tap is
  assert.equal(anchorAt(w.track, 40, 10, 0, [0.2, 0.2]).side, 2); assert.equal(anchorAt(w.track, 40, 10, 0, [0.8, 0.8]).h, 7);
  w.track.lay(44, 10, 2, 16, 16); w.track.lay(44, 10, 3, 16, 16);
  assert.equal(anchorAt(w.track, 44, 10), null, 'a corner where two diagonals meet');
  // the stroke frame: forward along h, l to the right of it (mirror: to the left)
  const a = { x: 10, y: 10, h: 2, z: 0 };
  assert.deepEqual(strokeHead(a, { a: 3, l: 1 }, false), { x: 9, y: 13, side: 3, h: 2, z: 0 });
  assert.deepEqual(strokeHead(a, { a: 3, l: 1 }, true), { x: 11, y: 13, side: 3, h: 2, z: 0 });
  assert.deepEqual(strokeHead(a, { a: 0, l: 0, h: 4 }, false), { x: 10, y: 10, side: 1, h: 6, z: 0 });
});

/** Build template `name` on the line (double where the template wants it), the four ways round. */
function placed(name, variant = 0, land = () => 4) {
  const w = world(land), mirror = !!(variant & 2), dir = variant & 1, other = ROW + ((dir ^ (mirror ? 1 : 0)) ? -1 : 1);
  line(w, ROW);
  if (TEMPLATES[name].double) line(w, other);
  const before = w.track.count;
  const plan = planTemplate(w.track, anchorAt(w.track, dir ? 44 : 14, ROW, dir), name, mirror);
  assert.equal(plan.error, null, `${name}: planned`);
  const r = w.b.build(plan.pieces, plan.spans);
  return { w, plan, r, before, other };
}

test('every template can be built on flat ground, all four ways round, and the graph stays exact', () => {
  for (const name of TEMPLATE_NAMES) for (let v = 0; v < 4; v++) {
    const { w, plan, r, before } = placed(name, v);
    assert.notEqual(r.status, 'red', `${name} v${v}: ${r.reasons.map(q => `${q.code}@${q.x},${q.y}`)}`);
    assert.equal(w.track.count, before + plan.pieces.filter(q => q.span === undefined).length + plan.spans.reduce((s, q) => s + q.span.n, 0), `${name} v${v}: every new piece laid`);
    assert.equal(w.graph.canonical(), new TrackGraph(w.track).canonical(), `${name} v${v}: incremental graph = rebuilt graph`);
    const kinds = [...w.graph.nodes.values()].map(n => n.kind);
    assert.ok(kinds.includes('switch') || kinds.includes('junction'), `${name} v${v}: it has switches`);
  }
});

test('every template can be built on sloping ground (the land eased round the line)', () => {
  const slope = (x, y) => 3 + Math.floor(y / 6) - 2;
  for (const name of TEMPLATE_NAMES) {
    const w = world(slope), z = 4 * 5;
    assert.notEqual(line(w, ROW, z).status, 'red');
    if (TEMPLATES[name].double) assert.notEqual(line(w, ROW + 1, z).status, 'red');
    const plan = planTemplate(w.track, anchorAt(w.track, 14, ROW, 0), name, false);
    const r = w.b.build(plan.pieces, plan.spans);
    assert.notEqual(r.status, 'red', `${name} on a slope: ${r.reasons.map(q => `${q.code}@${q.x},${q.y}`)}`);
    if (!['crossover', 'scissors'].includes(name)) assert.ok(r.earth.volume > 0, `${name} on a slope moves earth`);
  }
});

test('the ways through each layout (followed through the graph)', () => {
  const near = ROW, far = ROW + 1;
  // crossover: from the near track to the far one, one way only
  let { w } = placed('crossover');
  assert.ok(goes(w.graph, west(near), east(far)), 'crossover: near -> far');
  assert.ok(!goes(w.graph, west(far), east(near)), 'crossover: not far -> near');
  assert.ok(goes(w.graph, west(near), east(near)) && goes(w.graph, west(far), east(far)), 'crossover: both tracks straight on');
  // scissors: both ways
  ({ w } = placed('scissors'));
  assert.ok(goes(w.graph, west(near), east(far)) && goes(w.graph, west(far), east(near)), 'scissors: both ways across');
  assert.equal([...w.graph.nodes.values()].filter(n => n.kind === 'switch').length, 4, 'scissors: four switches');
  // passing loop: round the loop and back onto the line
  let plan;
  ({ w, plan } = placed('loop'));
  const mid = [14 + 5, near + 1, 0, 0];
  assert.ok(goes(w.graph, west(near), mid) && goes(w.graph, mid, east(near)), 'loop: into the loop and out again');
  assert.ok(goes(w.graph, west(near), east(near)), 'loop: the line straight on');
  // junction: each track to its own branch; the far track straight on over the diamond
  ({ w, plan } = placed('junction'));
  const [bn, bf] = [endOf(w.track, plan.heads[2]), endOf(w.track, plan.heads[3])];
  assert.ok(goes(w.graph, west(near), bn), 'junction: near track -> its branch (over the diamond)');
  assert.ok(goes(w.graph, west(far), bf), 'junction: far track -> its branch');
  assert.ok(goes(w.graph, west(far), east(far)) && goes(w.graph, west(near), east(near)), 'junction: both mains straight on');
  assert.ok(!goes(w.graph, west(far), bn), 'junction: the far track does not reach the near branch');
  // throat: both mains reach all four tracks
  ({ w, plan } = placed('throat'));
  const tracks = [east(near), east(far), endOf(w.track, plan.heads[4]), endOf(w.track, plan.heads[5])];
  for (const from of [west(near), west(far)]) for (const to of tracks) assert.ok(goes(w.graph, from, to), `throat: ${from} -> ${to}`);
  // flying junction: the near branch goes over both tracks on a bridge, nothing touches the far track there
  ({ w, plan } = placed('flying'));
  assert.equal(plan.spans.length, 1);
  assert.ok(goes(w.graph, west(near), endOf(w.track, plan.heads[2])), 'flying: near track -> its branch over the bridge');
  assert.ok(goes(w.graph, west(far), endOf(w.track, plan.heads[3])), 'flying: far track -> its branch');
  assert.ok(!goes(w.graph, west(far), endOf(w.track, plan.heads[2])), 'flying: the far track does not reach the near branch');
  const ends = [plan.heads[2], plan.heads[3]];
  assert.ok(Math.abs(ends[0].x - ends[1].x) === 1 && ends[0].y === ends[1].y && ends[0].h === ends[1].h, 'flying: the two branches end side by side');
  // wye: from the tail up both legs, onto the line both ways
  ({ w, plan } = placed('wye'));
  const tail = endOf(w.track, plan.heads[1]), up = [tail[0], tail[1], tail[2], otherSide(tail[2], tail[3])];
  assert.ok(goes(w.graph, up, east(near)) && goes(w.graph, up, [X0, near, 0, 2]), 'wye: the tail leads onto the line both ways');
});

test('a double layout lies on the side of the other track; the plan never changes the track', () => {
  const w = world();
  line(w, ROW); line(w, ROW - 1);
  const hash = w.track.hash(), a = anchorAt(w.track, 14, ROW, 0);
  const left = planTemplate(w.track, a, 'crossover', true), right = planTemplate(w.track, a, 'crossover', false);
  assert.equal(w.track.hash(), hash);
  assert.equal(left.pieces.length, 2, 'mirrored: only the two crossover halves are new');
  assert.ok(right.pieces.length > 2, 'the other side lays a new track too');
  assert.equal(planTemplate(w.track, null, 'crossover').error, 'template-none');
});

/** Template `name` on a diagonal line (double where it wants that), the ways round: dir, mirrored, and the other diagonal (heading 7). */
function diagonal(name, variant, up = false, land = () => 4) {
  const w = world(land, 64), dir = variant & 1, mirror = !!(variant & 2), Y = y => (up ? 62 - y : y);
  const lay = (x, y) => { const p = planPieces(w.track, { x, y: Y(y), side: up ? 1 : 3, h: up ? 7 : 1, z: 16 }, [['88S']]); assert.equal(p.error, null); assert.notEqual(w.b.build(p.pieces, p.spans).status, 'red'); };
    lay(6, 6);
  const right = mirror !== !!dir !== up;                                    // which side of the first line the layout lies on
  if (TEMPLATES[name].double) lay(right ? 7 : 6, right ? 6 : 7);
  const t = dir ? 44 : 12, a = anchorAt(w.track, t, Y(t), dir, up ? [0.7, 0.7] : [0.7, 0.3]);
  if (TEMPLATES[name].double) assert.ok(hasSecond(w.track, a, mirror), `${name} v${variant}: the second track is on its side`);
  const before = w.track.count, plan = planTemplate(w.track, a, name, mirror);
  return { w, a, plan, before, r: w.b.build(plan.pieces, plan.spans) };
}

test('every template on a diagonal line, all ways round and on both diagonals: built, and the graph exact', () => {
  for (const up of [false, true]) for (const name of TEMPLATE_NAMES) for (let v = 0; v < 4; v++) {
    const { w, plan, r, before } = diagonal(name, v, up), at = `${name} v${v}${up ? ' up' : ''}`;
    assert.equal(plan.error, null, at); assert.notEqual(r.status, 'red', `${at}: ${r.reasons.map(q => `${q.code}@${q.x},${q.y}`)}`);
    assert.ok(w.track.count > before); assert.equal(w.graph.canonical(), new TrackGraph(w.track).canonical(), at);
  }
});

test('the ways through each diagonal layout', () => {
  // the main tracks' ends: near = strokes[0], far = strokes[1], in and out
  const ways = (name, v = 0) => {
    const { w, a, plan } = diagonal(name, v), t = TEMPLATES[name].diag, mirror = !!(v & 2);
    const into = i => endOf(w.track, strokeHead(a, t[i], mirror));             // the piece before the layout
    return { w, plan, near: into(0), far: into(1), end: i => endOf(w.track, plan.heads[i]), can: (x, y) => goes(w.graph, x, y) };
  };
  for (const v of [0, 1, 2, 3]) {
    let q = ways('crossover', v); const out = i => q.end(i);
    assert.ok(q.can(q.near, out(1)) && !q.can(q.far, out(0)) && q.can(q.near, out(0)) && q.can(q.far, out(1)), `crossover v${v}`);
    q = ways('scissors', v); assert.ok(q.can(q.near, out(1)) && q.can(q.far, out(0)), `scissors v${v}`);
    assert.equal([...q.w.graph.nodes.values()].filter(n => n.kind === 'switch').length, 4);
    q = ways('loop', v); assert.equal([...q.w.graph.nodes.values()].filter(n => n.kind === 'switch').length, 2);
    for (const name of ['junction', 'flying']) {
      q = ways(name, v);
      assert.ok(q.can(q.near, out(2)) && q.can(q.far, out(3)) && !q.can(q.far, out(2)) && !q.can(q.near, out(3)), `${name} v${v}: each track to its own branch`);
      assert.ok(q.can(q.near, out(0)) && q.can(q.far, out(1)), `${name} v${v}: straight on`);
      const [a, b] = [q.plan.heads[2], q.plan.heads[3]]; assert.equal(Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 1, `${name}: side by side`); assert.equal(a.h, b.h);
    }
    q = ways('throat', v); for (const from of [q.near, q.far]) for (const i of [0, 1, 4, 5]) assert.ok(q.can(from, out(i)), `throat v${v} to ${i}`);
    q = ways('wye', v); const [x, y, p, s] = out(1), up = [x, y, p, otherSide(p, s)], back = [...q.near.slice(0, 3), otherSide(q.near[2], q.near[3])];
    assert.ok(q.can(up, out(0)) && q.can(up, back), `wye v${v}: the tail leads onto the line both ways`);
  }
});

test('the junction\'s branches end side by side along the grid', () => {
  for (let v = 0; v < 4; v++) { const { plan } = placed('junction', v), [a, b] = [plan.heads[2], plan.heads[3]]; assert.equal(a.h, b.h); assert.equal(a.h % 2, 0); assert.equal(Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 1); }
});

test('snapping: the tapped tile, or track right beside it', () => {
  const w = world(); line(w, ROW);
  assert.deepEqual([snapAt(w.track, 10.5, ROW + 0.5).y, snapAt(w.track, 10.5, ROW + 1.4)?.y, snapAt(w.track, 10.5, ROW + 2.5)], [ROW, ROW, null]);
});
