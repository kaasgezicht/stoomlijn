// The land (PLAN §88): bent light, wandering borders, the same picture whatever chunk or path of the view it was drawn by, and its rocks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../sim/gen/index.js';
import { GEN_VERSION, PRESETS } from '../../sim/gen/params.js';
import { renderChunk, RAMPS } from '../../render/terrain.js';
import { landBlend } from '../../render/landblend.js';
import { textureOf, OWN, OWN_COLOURS, UW, UH } from '../../render/landtex.js';
import { FineLand } from '../../render/fineland.js';
import { Frame } from '../../render/frame.js';
import { drawRock, rockShade, KINDS } from '../../render/boulder.js';
import { GROUND, CHUNK } from '../../sim/map.js';

globalThis.ImageData ||= class { constructor(d, w, h) { Object.assign(this, { data: d, width: w, height: h }); } };
const map = generate(256, 'land', { v: GEN_VERSION, ...PRESETS.continent }), N = map.w / CHUNK, data = [];
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) data.push(map.chunkData(i, j));
const mixed = data.map(d => landBlend(d));

test('water never climbs a slope, and what people laid keeps its tile but for an edge', () => {
  let n = 0;
  data.forEach((d, q) => {
    const L = mixed[q], an = d.n + 2 * d.M, G = (i, j) => d.mg[(j + d.M) * an + i + d.M];
    for (let j = 0; j < d.n; j++) for (let i = 0; i < d.n; i++) if (L.mixed(i, j)) for (const [u, v] of [[0.5, 0.5], [0.1, 0.5], [0.9, 0.9], [0.3, 0.05]]) {
      n++; const own = G(i, j), p = { ...L.pick((d.x0 + i + u) * 16, (d.y0 + j + v) * 16, i, j, false) };
      if (own !== GROUND.water) assert.notEqual(p.g, GROUND.water, 'no water on a tile that is not level');
      if ([GROUND.lane, GROUND.yard].includes(own) && u === 0.5 && v === 0.5) assert.equal(p.g, own); assert.ok(p.rim >= 0 && p.rim <= 1);
    }
  });
  assert.ok(n > 200, `${n} places looked at`);
});

test('neighbouring chunks agree on the borders and the light', () => {
  let n = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i + 1 < N; i++) {
    const a = mixed[j * N + i], b = mixed[j * N + i + 1], m = data[0].n;
    for (let y = 0; y <= m; y++) assert.equal(a.corner[y * (m + 1) + m], b.corner[y * (m + 1)]);
    for (let y = 0; y < m; y++) for (const u of [0.2, 0.7]) { const X = ((i + 1) * m + u) * 16, Y = (j * m + y + 0.4) * 16; if (y > 1 && y < m - 2) { n++; assert.equal(a.pick(X, Y, m, y, true).g, b.pick(X, Y, 0, y, true).g); } }
  }
  assert.ok(n > 50);
});

test('every texture joins at its edges, stays small beside the light and leaves most of the ground plain', () => {
  for (const S of [2, 4]) for (const g of Object.keys(RAMPS)) {
    const t = textureOf(+g, S); assert.equal(t.a.length, UW * UH * S * S); let own = 0, big = 0;
    for (const v of t.a) if (v >= OWN) { own++; assert.ok(OWN_COLOURS[v - OWN]); } else if (Math.abs(v) > 640) big++;
    assert.ok(own < t.a.length * 0.02 && big < t.a.length * (+g === GROUND.street ? 0.4 : 0.3), `ground ${g} at ${S}: ${own} ${big}`);
  }
});

const frameOf = (img, ox, oy, w, h) => {
  const f = new Frame(w, h); f.code = new Uint8Array(w * h); f.clear(0xff000000);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = ox + x - img.x, Y = oy + y - img.y; if (X < 0 || Y < 0 || X >= img.w || Y >= img.h) continue; const k = Y * img.w + X, q = y * w + x; if (img.dep[k] === -Infinity) continue; f.FB[q] = img.col[k]; f.FD[q] = img.dep[k]; f.code[q] = img.wat[k]; }
  return f;
};
test('a view moved along shows what one drawn afresh shows, water and all', () => {
  const q = data.findIndex(d => { const w = d.mg.filter(g => g === GROUND.water).length; return w > 80 && w < d.mg.length / 2; }), img = renderChunk(data[Math.max(0, q)]), W = 90, H = 70;
  for (const m of [2, 4]) {
    const A = new FineLand(); let x = Math.round(img.x + img.w / 2 - 45), y = Math.round(img.y + img.h / 2 - 20);
    for (const [dx, dy, t] of [[0, 0, 0], [3, 0, 0], [-7, 2, 1], [0, -5, 1], [1, 1, 2], [40, 30, 2], [0, 0, 5], [-200, 0, 5], [200, 0, 6]]) {
      x += dx; y += dy; const f = frameOf(img, x, y, W, H), a = new Frame(W * m, H * m), b = new Frame(W * m, H * m); a.enlarge(f, m); b.enlarge(f, m);
      A.draw(a, f, m, x, y, t); new FineLand().draw(b, f, m, x, y, t); let bad = 0; for (let k = 0; k < a.FB.length; k++) if (a.FB[k] !== b.FB[k]) bad++;
      assert.equal(bad, 0, `${m}x after ${dx},${dy}: ${bad} pixels differ`);
    }
    const f = frameOf(img, x, y, W, H); A.draw(new Frame(W * m, H * m), f, m, x, y, 6); assert.equal(A.drawn, 0, 'a still view is not drawn again');
  }
});

test('rocks: every kind at every size, growing with it, with a shadow', () => {
  for (let k = 0; k < KINDS; k++) {
    const n = [1, 2, 4].map(S => { const r = drawRock(k, S); let c = 0; for (const v of r.col) if (v) c++; return c / S / S; }); let shade = 0; rockShade(k, () => shade++);
    assert.ok(n[2] > 25 && n[0] / n[2] > 0.8 && n[0] / n[2] < 1.7, `${k}: ${n}`); assert.ok(shade > 20);
  }
});
