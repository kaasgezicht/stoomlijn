// Rails seen through trees and buildings while building (R4, PLAN §82.3): only with a rail tool and the switch on, only
// where something hides the rail, at every zoom, and not over what moves in front.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { RailLines, linesWanted } = await import('../../render/raillines.js');
const { FineTrack } = await import('../../render/finetrack.js');
const { Frame } = await import('../../render/frame.js');
const { DEFAULTS } = await import('../../ui/settings.js');
const { T } = await import('../../ui/strings.js');
const { field, RailPlayer } = await import('./railplayer.js');

const world = () => { const w = field(), p = new RailPlayer(w).ground(10, 12, 0); for (let i = 0; i < 9; i++) p.press('straight', ''); p.press('right', ''); p.press('right', ''); p.press('straight', ''); p.build(); return w; };
const LAND = 0xff408040, WALL = 0xff202080;
/** A frame of S pixels a unit over the line: level land, and a wall in front of the right half of it, `near` deeper than the land. */
function look(w, S, near = 40) {
  const W = 480, H = 320, f = new Frame(W, H), ox = Math.round(-40 * S), z = w.map.corner(10, 12) * 8, oy = Math.round((165 - z) * S), cut = Math.round(40 * S) - ox;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = 2 * ((y + 0.5 + oy) / S) + 3 * z; f.FD[y * W + x] = x >= cut ? d + near : d + 2; f.FB[y * W + x] = x >= cut ? WALL : LAND; }
  const l = new RailLines(w.map, new FineTrack(w.map)), wait = l.find(f, S, ox, oy, [[0, 0], [1, 0], [0, 1], [1, 1]], () => 0); return { f, l, cut, wait };
}

test('the lines are there with a rail tool in hand and the switch on, else not', () => {
  assert.equal(DEFAULTS.railLines, true); const on = { railLines: true };
  for (const t of Object.keys(T.build.tools)) { assert.equal(linesWanted(on, t), t !== 'terraform', t); assert.equal(linesWanted({ railLines: false }, t), false, t); }
  assert.equal(linesWanted(on, null), false);
});

test('at every zoom only the hidden part of a line is drawn', () => {
  const w = world();
  for (const S of [0.25, 0.5, 1, 2, 4]) {
    const { f, l, cut, wait } = look(w, S), was = f.FB.slice(); assert.equal(wait, 0); assert.ok(l.n > 20, `${S}: ${l.n}`); l.paint(f); let n = 0;
    f.FB.forEach((c, k) => { if (c !== was[k]) { n++; assert.ok(k % f.W >= cut, `${S}: only where the wall stands`); } }); assert.ok(n > 10, `${S}: ${n}`);
    assert.equal(look(w, S, 4).l.n, 0, `${S}: what lies hardly nearer hides nothing`);
  }
});

test('something that came in front since covers them; the marks for the improved lighting; more than fits at first', () => {
  const { f, l } = look(world(), 2), was = f.FB.slice(), train = k => k % f.W % 9 < 4; f.FD.forEach((d, k) => { if (train(k)) f.FD[k] += 50; }); l.paint(f, true); let n = 0; f.FB.forEach((c, k) => { if (c !== was[k]) { n++; assert.ok(!train(k), 'a train in front stays whole, without line or edge'); } }); assert.ok(n > 20);
  assert.ok([...f.FB].some(c => c >>> 24 === 0xfd)); l.n = l.all; for (let i = 0; i < 9000; i++) l.put(i, i); assert.equal(l.at[l.n - 1], 8999); assert.equal(l.deep[l.n - 1], 8999);
});

test('track that is taken away has no line; what takes long waits for the next frame', () => {
  const w = world(), { f, l } = look(w, 1); assert.ok(l.n); for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) if (w.track.bitsAt(x, y)) w.builder.demolish(x, y);
  l.find(f, 1, -40, 0, [[0, 0], [1, 0]], () => 0); assert.equal(l.n, 0); let t = 0; const m = new RailLines(w.map, new FineTrack(w.map)); assert.ok(m.find(f, 1, 0, 0, [[0, 0], [1, 0], [0, 1]], () => (t += 2)) > 0);
});
