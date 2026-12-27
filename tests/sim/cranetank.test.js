// The repair engine's looks (S2, PLAN §118.5): its crane reaches a tile past either end, keeps clear of the engine all the way round, stands within the buffers at
// rest, its hook comes down to the rails, the same at every size; its wheels turn; it can't be bought yet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STOCK } from '../../sim/data.js';
import { MODELS } from '../../models/index.js';
import { DETAILED } from '../../models/detailed.js';
import { PALETTE } from '../../models/palette.js';
import { solid } from '../../render/detail.js';
import { drawJib, jibSprite, cranes, hasJib } from '../../render/jib.js';
import { REST, END, head, hookAt, jib, craneTank } from '../../models/locos/cranetank.js';

const OUT = { turn: 0, out: 1, down: 1, wound: 0 }, ends = ps => [Math.min(...ps.map(p => p.x0)), Math.max(...ps.map(p => p.x1))];

test('at rest it stands within the buffers; stretched, the hook hangs a tile past them, before and behind, down to the rails', () => {
  const { g, nx, o, st } = solid(craneTank(2), PALETTE, 2), long = [1e9, -1e9]; g.forEach((v, i) => { if (v) { const x = o[0] + (i % nx) * st; long[0] = Math.min(long[0], x); long[1] = Math.max(long[1], x + st); } }); assert.ok(Math.abs(long[1] - END) < 0.6 && Math.abs(long[0] + END) < 0.6, `the engine: ${long}`);
  const [a, b] = ends(jib(REST)); assert.ok(b <= END + 1.2 && a > -END, `${a} to ${b}`);
  assert.equal(hookAt(OUT).x, END + 16); assert.ok(hookAt(OUT).z < 0.5 && hookAt(OUT).z >= 0, 'on the rails'); assert.ok(hookAt(REST).z > 11, 'up');
  for (let i = 1; i <= 20; i++) { const p = v => ({ ...REST, out: v, down: v }); assert.ok(head(p(i / 20)).x > head(p((i - 1) / 20)).x && hookAt(p(i / 20)).z < hookAt(p((i - 1) / 20)).z); }
});

test('it turns all the way round without touching the engine, in or out', () => {
  const S = 2, { g, nx, ny, nz, o, st } = solid(craneTank(S), PALETTE, S), tall = new Map();        // how high the engine stands at each distance from the middle
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (g[(k * ny + j) * nx + i]) { const r = Math.floor(Math.hypot(o[0] + (i + 0.5) * st, o[1] + (j + 0.5) * st)); tall.set(r, Math.max(tall.get(r) || 0, o[2] + (k + 1) * st)); }
  for (const pose of [REST, { ...REST, out: 0.5 }, { ...OUT, down: 0 }]) for (const p of jib(pose, 4)) for (let x = p.x0; x < p.x1; x += 0.25) {
    if (Math.abs(x) < 2.3 || x > END) continue; let z = p.z0; while (z < p.z1 && !p.f(x, z)) z += 0.1; if (z >= p.z1) continue;        // its lowest point there; in the middle it stands on its ring
    const top = tall.get(Math.floor(Math.abs(x))) || 0; assert.ok(z > top - 0.3 || p.x0 > 11, `${x} from the middle: the crane at ${z}, the engine up to ${top}`);
  }
});

test('its crane is one size at 4x, 2x and 1x, whichever way it is turned; drawn alike each time', () => {
  const box = (w, h, dep, k) => { let q = [1e9, 1e9, -1e9, -1e9]; dep.forEach((d, i) => { if (d === -Infinity) return; const x = i % w, y = Math.floor(i / w); q = [Math.min(q[0], x), Math.min(q[1], y), Math.max(q[2], x + 1), Math.max(q[3], y + 1)]; }); return k(q); };
  const at = (pose, S) => { const W = 100 * S, H = 110 * S, f = { W, H, FB: new Uint32Array(W * H), FD: new Float32Array(W * H).fill(-Infinity) }; drawJib(f, 'loco.crane', pose, 0, W / 2, 75 * S, 0, S); return { b: box(W, H, f.FD, q => q.map((v, i) => v / S - (i % 2 ? 75 : 50))), f }; };
  for (let i = 0; i < 16; i++) for (const p of [REST, OUT]) {
    const pose = { ...p, turn: i * Math.PI / 8 }, a = at(pose, 4), b = at(pose, 2), s = jibSprite('loco.crane', pose, 0), c = box(s.w, s.h, s.dep, q => q.map((v, k) => v + (k % 2 ? s.oy : s.ox)));
    b.b.forEach((v, k) => assert.ok(Math.abs(v - a.b[k]) <= 1, `2x, turned ${i}/16: ${b.b} for ${a.b}`)); c.forEach((v, k) => assert.ok(Math.abs(v - a.b[k]) <= 1.6, `1x, turned ${i}/16: ${c} for ${a.b}`));
    assert.deepEqual(at(pose, 4).f.FB, a.f.FB); assert.equal(jibSprite('loco.crane', pose, 0), s, 'kept');
  }
});

test('only this engine has a crane; its wheels stand on the rails; it is at rest for now; it is sold', () => {
  assert.deepEqual(Object.keys(DETAILED).filter(hasJib), ['loco.crane']); assert.equal(cranes.pose(), REST); assert.deepEqual(Object.keys(STOCK.locos).filter(k => STOCK.locos[k].parts.some(p => p.model === 'loco.crane')), ['crane']); assert.equal(STOCK.locos.crane.parts[0].len, 1.7);
  assert.ok(Math.abs(Math.min(...DETAILED['loco.crane'].gear(1.7).map(p => p.z0))) < 0.01); assert.equal(MODELS['loco.crane'].phases, 8); assert.equal(MODELS['loco.crane'].angles, 32);
});
