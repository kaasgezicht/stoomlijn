// The light through the day (PLAN §58): the hours, what shines, grading a frame, and the shadows of bridges.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Light, lightAt, shining, shines, GLASS } from '../../render/light.js';
import { C } from '../../render/voxel.js';
import { objectLook } from '../../render/objects.js';
import { renderChunk } from '../../render/terrain.js';
import { lightHour, TICKS_PER_MONTH } from '../../sim/clock.js';
import { TileMap, GROUND } from '../../sim/map.js';
import { Track } from '../../sim/track/track.js';

const frame = (W, H, c) => { const FB = new Uint32Array(W * H).fill(c); return { W, H, FB }; };
const rgb = c => [c & 255, (c >> 8) & 255, (c >> 16) & 255];

test('one day and night a month, starting in the morning', () => {
  assert.equal(lightHour(0), 8); assert.equal(lightHour(TICKS_PER_MONTH / 2), 20); assert.equal(lightHour(TICKS_PER_MONTH * 7), 8);
  assert.deepEqual(lightAt(12), [1, 1, 1]); assert.deepEqual(lightAt(24), lightAt(0));
  for (let h = 0; h < 24; h += 0.05) { const a = lightAt(h), b = lightAt(h + 0.05); for (let k = 0; k < 3; k++) { assert.ok(a[k] > 0.3 && a[k] <= 1); assert.ok(Math.abs(a[k] - b[k]) < 0.03, `no jump at ${h.toFixed(2)}`); } }
  assert.equal(Light.stepOf(null), -1); assert.equal(Light.stepOf(12), -1); assert.ok(Light.stepOf(22) > 0);
});

// (render/marks.js and render/people.js's pop-ups draw over the lit picture, so its colours are free)
test('nothing else in the world has a colour that shines', () => {
  const on = new Set(shining().map(s => s[0])), own = /\['(glass|lamp|dialV|fire|siglit|siggreen)',/;
  const files = d => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(`${d}/${e.name}`) : e.name.endsWith('.js') ? [`${d}/${e.name}`] : []));
  let seen = 0;
  for (const f of [...files('render'), ...files('models')]) if (!/(light|marks)\.js$/.test(f)) for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (own.test(line)) continue;
    for (const [hex] of line.matchAll(/#[0-9a-f]{6}\b/g)) { seen++; assert.ok(!on.has(C(hex)) || (f.endsWith('people.js') && hex === '#ffd770'), `${f}: ${hex} would shine at night`); }
  }
  assert.ok(seen > 400);
  assert.equal(on.size, shining().length);
});

test('grading: daylight changes nothing, night darkens, lit things and outlines do not', () => {
  const keep = 0xffa8eaff, L = new Light([keep]), grass = C('#6aa846'), glass = C('#2b4264'), f = frame(64, 48, grass);
  L.grade(f, Light.stepOf(12), 0, 0, 0); assert.ok(f.FB.every(c => c === grass));
  for (const d of [0, 1, 2, 64, 65, 66, 128, 129, 130]) f.FB[20 * 64 + 20 + d] = glass; f.FB[5] = keep; f.FB[40 * 64 + 60] = C('#2ce068');
  L.grade(f, Light.stepOf(22), 3, -5, 0);
  assert.equal(f.FB[5], keep); assert.equal(f.FB[40 * 64 + 60], C('#2ce068'), 'a signal lamp keeps its colour');
  assert.ok(rgb(f.FB[20 * 64 + 20])[0] > 200, 'a window is lit');
  const far = rgb(f.FB[47 * 64]), near = rgb(f.FB[20 * 64 + 23]), g = rgb(grass);
  assert.ok(far[0] < g[0] * 0.4 && far[2] < g[2] * 0.7); assert.ok(near[0] >= far[0]);
  let pool = 0; for (let y = 14; y < 27; y++) for (let x = 14; x < 27; x++) if (rgb(f.FB[y * 64 + x])[0] > far[0]) pool++;
  assert.ok(pool > 10, `light around it (${pool})`); assert.ok(f.FB.every(c => c >>> 24 === 255));
  const a = frame(64, 48, grass), b = frame(64, 48, grass); a.FB[10 * 64 + 30] = b.FB[10 * 64 + 27] = C('#e8a83a');                // the view 3 px further: the same light
  L.grade(a, Light.stepOf(22), 0, 0, 0); L.grade(b, Light.stepOf(22), 3, 0, 0);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 61; x++) assert.equal(b.FB[y * 64 + x], a.FB[y * 64 + x + 3], `${x},${y}`);
});

test('homes put their lights out one by one, works keep theirs', () => {
  const kinds = new Map(shining().map(s => [s[0], s[1]])), lit = (kind, h) => { let n = 0; for (let v = 0; v < 2; v++) for (const c of objectLook(kind, v, 0).spr.col) if (kinds.has(c) && kinds.get(c) >= 2 && kinds.get(c) <= 4 && shines(kinds.get(c), h)) n++; return n; };
  const eve = lit('terrace', 21), late = lit('terrace', 23), night = lit('terrace', 3);
  assert.ok(eve > late && late > night && lit('terrace', 12) === 0, `${eve} ${late} ${night}`);
  assert.ok(lit('factory.mill', 3) === lit('factory.mill', 21) && lit('factory.mill', 3) > 20 && lit('factory.engine', 3) > 20); assert.ok(GLASS.size === 10);
});

test('a bridge throws its shadow on land and water, not on itself, and chunks agree', () => {
  const dale = () => { const m = new TileMap(96, 96); for (let y = 0; y <= 96; y++) for (let x = 0; x <= 96; x++) { m.setCorner(x, y, y < 20 || y > 40 ? 10 : 4); if (x < 96 && y < 96) m.setGround(x, y, GROUND.earth); }      // nothing grows there: a bush that gives way to the bridge takes its own shadow along
    for (let y = 24; y < 36; y++) for (let x = 0; x < 96; x++) { m.setGround(x, y, GROUND.water); m.setFlags(x, y, 5); } return m; };
  const draw = (type, cx) => { const m = dale(), t = m.track = new Track(m); if (type) t.addSpan({ kind: 'bridge', type, x: 28, y: 19, side: 3, h: 2, n: 23, z: 40, g: 0 }); return renderChunk(m.chunkData(1, cx)); };
  const at = (im, x, y) => { const X = x - im.x, Y = y - im.y; return X >= 0 && Y >= 0 && X < im.w && Y < im.h ? Y * im.w + X : -1; };
  const sum = c => rgb(c).reduce((a, b) => a + b);
  for (const type of ['viaduct', 'steel']) for (const cx of [1, 2]) {
    const bare = draw(null, cx), im = draw(type, cx); let dark = 0, wet = 0, light = 0;
    for (let y = im.y; y < im.y + im.h; y++) for (let x = im.x; x < im.x + im.w; x++) {
      const a = at(im, x, y), b = at(bare, x, y); if (a < 0 || b < 0 || im.dep[a] !== bare.dep[b] || im.dep[a] === -Infinity) continue;
      const d = sum(im.col[a]) - sum(bare.col[b]); if (d < -30) { dark++; if (im.wat[a]) wet++; } else if (d > 5) light++;
    }
    assert.ok(dark > 300 && wet > 100, `${type} chunk ${cx}: ${dark} darker, ${wet} of water`); assert.equal(light, 0);
  }
});
