// Voxel renderer and atlas: pure JS, so they are tested in Node too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { build, render, box, makePalette, VOXEL } from '../../render/voxel.js';
import { PALETTE } from '../../models/palette.js';
import { MODELS } from '../../models/index.js';
import { phasesOf, smallSprites } from '../../render/lodmake.js';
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
    if (def.small) { for (const s of phasesOf(name, def, 0.7)) assert.ok(s.col.filter(Boolean).length > 90, `${name}: ${s.w} x ${s.h}`); continue; }      // made from the detailed model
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

test('the wheels of tenders and wagons turn at 1x: every step shows, and after half a turn they are as before', () => {
  for (const name of ['wagon.coach', 'wagon.longFirst', 'wagon.timber', 'wagon.hopper', 'tender.mixed', 'tender.express']) {
    const { phases, dist } = MODELS[name], p = smallSprites(name, 3 * Math.PI / 4, Array.from({ length: phases }, (_, k) => k / phases * dist)), diff = (a, b) => a.col.reduce((s, c, i) => s + (c !== b.col[i]), 0);
    assert.equal(phases, 4); for (let i = 0; i < 4; i++) { const n = diff(p[i], p[(i + 1) % 4]); assert.ok(n >= 6 && n < 60, `${name} step ${i}: ${n} pixels`); }
  }
});

test('animated locos move their rods and wheels between phases, and loop after one turn', () => {
  for (const name of ['loco.tankengine', 'loco.mixed', 'loco.express', 'loco.stirling']) {
    const { phases, dist } = MODELS[name], pics = smallSprites(name, 3 * Math.PI / 4, Array.from({ length: phases + 1 }, (_, k) => k / phases * dist));      // broadside
    const off = (a, b) => { let n = 0; const at = (s, x, y) => (x < s.ox || y < s.oy || x >= s.ox + s.w || y >= s.oy + s.h ? 0 : s.col[(y - s.oy) * s.w + x - s.ox]); for (let y = -40; y < 20; y++) for (let x = -40; x < 40; x++) if (at(a, x, y) !== at(b, x, y)) n++; return n; };
    const steps = pics.slice(1).map((p, k) => off(p, pics[k])), last = off(pics[phases], pics[0]);
    assert.ok(Math.min(...steps) > 0, `${name}: a phase looks like the one before it: ${steps}`);
    assert.ok(last <= Math.max(...steps), `${name}: going round it jumps, ${last} pixels for ${steps} in a step`);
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
