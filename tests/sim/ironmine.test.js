// The iron mine's buildings (I2, PLAN §45): the rock cutting stays on the site and out of the way of the tubs, the gallery and the train.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SITES } from '../../models/sites/works/index.js';
import { MINE, GALLERY, TRACK_Y, TUB_Z } from '../../models/bulk/layout.js';

const parts = Object.values(SITES.ironmine.parts).flatMap(([recipe]) => recipe(2));
/** The material at a point, or null. */
const solid = (x, y, z) => { for (const { b, f, m } of parts) { if (x < b[0] || y < b[1] || z < b[2] || x > b[3] || y > b[4] || z > b[5]) continue; const r = f ? f(x, y, z) : true, k = r && (typeof m === 'function' ? m(x, y, z) : m); if (k) return k; } return null; };

test('everything of the iron mine stands on its own tiles, the track and the gallery free', () => {
  for (const { b } of parts) assert.ok(b[0] >= -58 && b[3] <= 58 && b[1] >= -33 && b[4] <= TRACK_Y - 8, `${b.map(Math.round)}`);
  for (let x = -55; x < 56; x += 1.5) for (let z = 20; z < 34; z++) assert.equal(solid(x, TRACK_Y + GALLERY.y, z), null, `gallery at ${x}, ${z}`);
});

test('a tub gets from the adit up to the bin without touching rock; rock stands over and behind the adit', () => {
  const { shaft: a, bunker: b, rise } = MINE.ironmine;
  for (let x = a.x + 5; x < b.x0 - 1; x++) { const z = rise + (TUB_Z - rise) * (x - a.x - 3) / (b.x0 - a.x); for (const y of [-2.5, 0, 2.5]) for (const up of [2, 5, 8]) assert.equal(solid(x, a.y + y, z + up), null, `${x}, ${y}, ${up}`); }
  assert.equal(solid(a.x - 8.6, a.y, 5), 'soot', 'the adit is open and dark'); let rock = 0, n = 0;
  for (let x = -51; x < a.x; x++) for (let z = 1; z < 20; z++) { n++; if (/^(cliff|ore|hedge)/.test(solid(x, -31, z))) rock++; } assert.ok(rock > n * 0.95, `${rock} of ${n}`);
});
