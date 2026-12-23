// Voxel renderer and atlas: pure JS, so they are tested in Node too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { build, render, box, makePalette, VOXEL } from '../../render/voxel.js';
import { PALETTE } from '../../models/palette.js';
import { MODELS } from '../../models/index.js';
import { encodePNG } from '../../tools/png.js';

const pal = makePalette([['a', ['#000000', '#808080', '#ffffff']], ['b', ['#ff0000', '#ff8080', '#ffc0c0']]]);

test('a box becomes a hollow shell of surface voxels', () => {
  const m = build([box(0, 4, 0, 4, 0, 4, 'a')], pal);
  const side = 4 / VOXEL;
  assert.equal(m.n, side ** 3 - (side - 2) ** 3);
});

test('unknown materials are reported, not drawn black', () => {
  assert.throws(() => build([box(0, 1, 0, 1, 0, 1, 'nope')], pal), /unknown material "nope"/);
});

test('render is deterministic and the top of a box is lit more than its shaded side', () => {
  const m = build([box(-4, 4, -4, 4, 0, 8, 'a')], pal);
  const s1 = render(m, 0, pal), s2 = render(m, 0, pal);
  assert.deepEqual(s1.col, s2.col);
  const at = (x, y) => s1.col[(y - s1.oy) * s1.w + (x - s1.ox)] & 0xff;   // red channel
  // screen point of the top centre (0,0,8) and of the +y side face (-1, 4, 4)
  const top = at(0, -8), side = at(-1 - 4, Math.round((-1 + 4) / 2 - 4));
  assert.ok(top > side, `top ${top} vs side ${side}`);
});

test('every model builds with the shared palette', () => {
  for (const [name, def] of Object.entries(MODELS)) {
    const m = build(def.recipe(), PALETTE);
    assert.ok(m.n > (/^pit\.(saw|top|low)/.test(name) ? 150 : /^(gantry\.rail|line\.|bulk\.|mine\.|works\.)/.test(name) ? 200 : 500), `${name} has ${m.n} voxels`);
  }
});

test('the baked atlas lists every model with all its angles and phases', () => {
  const meta = JSON.parse(readFileSync(new URL('../../atlas/main.json', import.meta.url)));
  for (const [name, def] of Object.entries(MODELS)) {
    assert.ok(meta.models[name], `${name} missing: run node tools/bake-atlas.js`);
    assert.equal(meta.models[name].frames.filter(Boolean).length, def.angles * (def.phases || 1));
    assert.equal(meta.models[name].phases, def.phases || 1);
  }
});

test('animated locos move their rods and wheels between phases, and loop after one turn', () => {
  for (const name of ['loco.tankengine', 'loco.mixed', 'tender.mixed']) {
    const r = MODELS[name].recipe, th = 0;
    const pic = ph => { const s = render(build(r(ph), PALETTE), th, PALETTE); return [s.w, s.h, ...s.col].join(','); };
    const a = pic(0), b = pic(0.25), c = pic(1);
    assert.notEqual(a, b, `${name}: phase 0 and 0.25 look the same`);
    assert.equal(a, c, `${name}: phase 1 is not back at phase 0`);
  }
});

test('the PNG writer round-trips pixels', () => {
  const w = 3, h = 2, px = Uint8Array.from({ length: w * h * 4 }, (_, i) => (i * 37) & 255);
  const png = encodePNG(w, h, px);
  assert.deepEqual([...png.subarray(1, 4)], [80, 78, 71]);
  const idat = png.indexOf('IDAT'), len = png.readUInt32BE(idat - 4);
  const raw = inflateSync(png.subarray(idat + 4, idat + 4 + len));
  for (let y = 0; y < h; y++) assert.deepEqual([...raw.subarray(y * (w * 4 + 1) + 1, (y + 1) * (w * 4 + 1))], [...px.subarray(y * w * 4, (y + 1) * w * 4)]);
});
