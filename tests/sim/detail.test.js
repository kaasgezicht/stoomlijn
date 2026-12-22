// The detailed style (PLAN §68): sprites drawn finer from the same recipes, at any number of pixels a world unit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { solid, draw, shadowOf, STYLES } from '../../render/detail.js';
import { box, cylX, cylZ } from '../../render/voxel.js';
import { PALETTE } from '../../models/palette.js';
import { STUDY } from '../../models/study/index.js';

const at = (s, S, x, y) => { const i = Math.floor(x * S) - s.ox, j = Math.floor(y * S) - s.oy, k = j * s.w + i; return i < 0 || j < 0 || i >= s.w || j >= s.h ? null : { c: s.col[k], d: s.dep[k] }; };
const step = (name, c) => PALETTE.MAT[PALETTE.MI[name]].r.indexOf(c);

test('the study models fill and draw at every size, in the same place, the same each time', () => {
  for (const [name, f] of Object.entries(STUDY)) {
    const sizes = [1, 2, 4].map(S => { const g = solid(f(S), PALETTE, S); return [S, draw(g, 0.7, PALETTE), draw(g, 0.7, PALETTE)]; });
    for (const [S, a, b] of sizes) {
      assert.deepEqual(a.col, b.col, name); assert.equal(a.col.length, a.w * a.h);
      a.col.forEach((c, k) => { if ((c !== 0) !== (a.dep[k] > -Infinity)) assert.fail(`${name}: a pixel without depth`); });
      const box0 = s => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; s.col.forEach((c, k) => { if (c) { const x = k % s.w, y = Math.floor(k / s.w); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }); return [x0 + s.ox, x1 + 1 + s.ox, y0 + s.oy, y1 + 1 + s.oy]; };
      const A = box0(a).map(v => v / S), B = box0(sizes[2][1]).map(v => v / 4);
      A.forEach((v, i) => assert.ok(Math.abs(v - B[i]) < 2.6, `${name} at ${S}: edge ${i} at ${v}, ${B[i]} at 4`));
    }
  }
});

test('depth is the world depth of what a pixel shows', () => {
  const s = draw(solid([box(-4, 4, -4, 4, 0, 6, 'ashlar')], PALETTE, 4), 0, PALETTE), top = at(s, 4, 0, -6);      // the middle of the lid: (0, 0, 6)
  assert.ok(Math.abs(top.d - 6) < 0.6, `${top.d}`);
});

test('a thing shades what lies behind it from the sun, and only then', () => {
  const lid = box(-8, 8, -8, 8, 0, 1, 'ashlar'), post = box(-1, 1, -1, 1, 1, 9, 'ashlar');
  const look = (pr, style) => step('ashlar', at(draw(solid(pr, PALETTE, 4), 0, PALETTE, style), 4, 4 + 1, 1.5 - 1).c);      // the lid at (4, -1)
  assert.ok(look([lid, post], STYLES.rich) < look([lid], STYLES.rich));
  assert.equal(look([lid, post], STYLES.clean), look([lid], STYLES.clean));
  const on = shadowOf(solid([post], PALETTE, 4), 0), n = on.on.reduce((a, b) => a + b, 0);
  assert.ok(n > 50 && n < on.on.length);
});

test('flat faces are one colour, round ones run in steps, no pixel stands alone', () => {
  const flat = draw(solid([box(-6, 6, -6, 6, 0, 6, 'ashlar')], PALETTE, 4), 0, PALETTE, STYLES.clean), row = [];
  for (let x = -4; x <= 4; x += 0.25) row.push(at(flat, 4, x, -6).c);
  assert.equal(new Set(row).size, 1);
  for (const m of [cylX(0, 5, 4, -8, 8, 'soot'), cylZ(0, 0, 4, 0, 9, 'soot')]) {
    const s = draw(solid([m], PALETTE, 4), 0.3, PALETTE, STYLES.clean), M = PALETTE.MAT[PALETTE.MI.soot].r; let alone = 0, seen = new Set();
    for (let y = 1; y < s.h - 1; y++) for (let x = 1; x < s.w - 1; x++) { const k = y * s.w + x, c = s.col[k]; if (!M.includes(c)) continue; seen.add(c); const nb = [k - 1, k + 1, k - s.w, k + s.w, k - s.w - 1, k - s.w + 1, k + s.w - 1, k + s.w + 1].map(q => s.col[q]); if (nb.every(q => M.includes(q)) && !nb.includes(c)) alone++; }
    assert.ok(alone <= 2, `${alone} alone`); assert.ok(seen.size >= 3);
  }
});
