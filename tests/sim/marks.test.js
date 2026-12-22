// Marks in square pixels (PLAN §53): everything on the grid of 2 px, no gaps, long lines cut to the screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pxLine, pxRimmed, pxDisc, pxRing, pxPoly, pxBothWays } from '../../render/marks.js';

const paper = () => { const r = []; return { r, fillStyle: '', fillRect(x, y, w, h) { r.push([x, y, w, h, this.fillStyle]); } }; };
const even = r => r.every(q => q.slice(0, 4).every(v => Number.isInteger(v) && v % 2 === 0) && q[2] > 0 && q[3] > 0);

test('every mark lies on the grid', () => {
  const c = paper(); pxRimmed(c, [[3.3, 7.9], [61.2, 31.4], [20.7, 90.1]], '#fff', 3.5); pxLine(c, [[0, 0], [50, 21]], '#fff', 2, { dash: [4, 6], closed: true });
  pxDisc(c, 40.4, 41.7, 9.3, '#fff'); pxRing(c, 70.1, 30.9, 22.4, 11.2, 4, '#fff'); pxPoly(c, [[1.5, 1.5], [30.2, 9.7], [8.1, 25.3]], '#fff'); pxBothWays(c, 33.3, 21.1, true, 2, '#fff');
  assert.ok(c.r.length > 80 && even(c.r), JSON.stringify(c.r.find(q => !even([q]))));
});
test('a slope has no gaps, whichever way it is drawn', () => {
  for (const [a, b] of [[[0, 0], [100, 47]], [[100, 47], [0, 0]], [[0, 0], [31, 90]], [[0, 90], [31, 0]]]) {
    const c = paper(); pxLine(c, [a, b], '#fff', 4); const flat = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]), k = flat ? 0 : 1, runs = c.r.sort((p, q) => p[k] - q[k]);
    for (let i = 1; i < runs.length; i++) { assert.equal(runs[i][k], runs[i - 1][k] + runs[i - 1][k + 2]); assert.ok(Math.abs(runs[i][1 - k] - runs[i - 1][1 - k]) <= 2); }
  }
});
test('a line from far outside costs no more than the screen', () => { const c = paper(); pxLine(c, [[-1e7, -4e6], [1e7, 5e6]], '#fff', 2); assert.ok(c.r.length < 4000, String(c.r.length)); });
