// The running gear of every engine with outside cylinders (PLAN §73): the crosshead stays between the wheel and the cylinder,
// the rods keep clear of the rails, the valve gear's linkage closes at any wheel angle, and the cylinders stand inside the engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STOCK } from '../../sim/data.js';
import { DETAILED } from '../../models/detailed.js';
import { linkage, liveGear } from '../../models/locos/gear.js';
import { TANK } from '../../models/locos/tankengine.js';
import { CRANE } from '../../models/locos/cranetank.js';
import { MIXED } from '../../models/locos/mixed.js';
import { GOODS } from '../../models/locos/goods.js';
import { HEAVY } from '../../models/locos/heavy.js';

test('all engines and their tenders have a detailed model', () => {
  for (const [k, l] of Object.entries(STOCK.locos)) for (const p of l.parts) assert.ok(DETAILED[p.model], `${k}: ${p.model}`);
});

test('pistons, crossheads and valve gear have the room they need, all the way round', () => {
  for (const [name, o] of Object.entries({ TANK, MIXED, GOODS, HEAVY, CRANE })) {
    assert.ok(o.cyl[0] < o.cyl[1] && o.yc + o.rcyl < 7.5, name);
    for (let i = 0; i < 64; i++) {
      const a = i * Math.PI / 32, z = o.R - o.rc * Math.sin(a), hx = o.drivers[0] + o.rc * Math.cos(a) + Math.sqrt(o.L ** 2 - (z - o.cz) ** 2);
      assert.ok(hx + 0.9 < o.cyl[0], `${name}: crosshead at ${hx} in its cylinder`); assert.ok(hx - 1 > o.drivers[0] + o.rc, `${name}: crosshead at the crank`);
      if (o.link) { const k = linkage(o, a); for (const p of ['tail', 'die', 'top', 'valve', 'foot', 'arm']) assert.ok(k[p].every(Number.isFinite), `${name} ${p}`); assert.ok(k.foot[1] > 0.8 && k.tail[1] > 0.8, `${name}: clear of the rails`); }
      assert.ok(liveGear(o, a * o.R).every(p => [p.x0, p.x1, p.z0, p.z1].every(Number.isFinite) && p.z0 > -0.01), name);
    }
  }
});
