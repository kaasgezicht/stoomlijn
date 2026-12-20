// The 50-seed check (B1): every default world has room to build, varied relief and
// connected lowlands; each map shape looks like what it says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../../sim/gen/index.js';
import { PRESETS, GEN_VERSION } from '../../sim/gen/params.js';
import { stats } from './genstats.js';
import { survey } from '../../sim/gen/siteutil.js';
import { INDUSTRY_TYPES } from '../../sim/gen/industry.js';

export const MIN_VILLAGES = 4;

/** Sites on the largest piece of gentle land (reachable over land from each other): { villages, types }. */
function reachable(m) {
  const sv = survey(m), on = (x, y) => sv.comp[y * m.w + x] === sv.main;
  const villages = m.sites.villages.filter(v => { for (let k = 0; k < v.plots.length; k += 3) if (on(v.plots[k], v.plots[k + 1])) return true; return false; }).length;
  const types = new Set(m.sites.industries.filter(s => on(s.track[0], s.track[1])).map(s => s.type));
  return { villages, types };
}

const preset = p => ({ v: GEN_VERSION, ...PRESETS[p] });

test('50 seeds of the default world: room to build, relief, connected lowlands, rivers, sites reachable over land', () => {
  let high = 0;
  for (let i = 0; i < 50; i++) {
    const seed = 'check' + i, m = generate(256, seed), s = stats(m), r = reachable(m);
    assert.ok(r.villages >= MIN_VILLAGES, `seed ${seed}: ${r.villages} villages reachable over land`);
    assert.deepEqual([...r.types].sort(), [...INDUSTRY_TYPES].sort(), `seed ${seed}: every industry type reachable over land`);
    const at = `seed ${seed}: ${JSON.stringify(s)}`;
    assert.ok(s.land > 0.55 && s.land < 0.92, `land share — ${at}`);
    assert.ok(s.flat > 0.3, `enough level land to build on — ${at}`);
    assert.ok(s.bigLow > 0.85, `the gentle land is one connected piece — ${at}`);
    assert.ok(s.maxH >= 6, `some relief — ${at}`);
    assert.ok(s.rivers > 0, `rivers — ${at}`);
    assert.ok(s.edgeWater > 0.25, `a coast along the edges — ${at}`);
    if (s.maxH >= 16) high++;
  }
  assert.ok(high >= 25, `at least half the worlds have real mountains (${high}/50)`);
});

test('islands: sea at the edges and several islands', () => {
  for (let i = 0; i < 10; i++) {
    const s = stats(generate(256, 'isl' + i, preset('archipelago')));
    assert.ok(s.edgeWater > 0.8 && s.land < 0.5 && s.islands >= 2, JSON.stringify(s));
  }
});

test('inland: land to the edges', () => {
  for (const p of ['alpine', 'lakes', 'canyonlands']) for (let i = 0; i < 5; i++) {
    const s = stats(generate(256, 'in' + i, preset(p)));
    assert.ok(s.edgeWater < 0.35 && s.land > 0.65, `${p}: ${JSON.stringify(s)}`);
  }
});

test('presets differ the way their names say', () => {
  const avg = (p, k) => { let t = 0; for (let i = 0; i < 6; i++) t += stats(generate(256, 'pr' + i, preset(p)))[k]; return t / 6; };
  assert.ok(avg('alpine', 'maxH') > avg('lowlands', 'maxH') + 6, 'Alpine is higher than Lowlands');
  assert.ok(avg('lakes', 'lakes') > avg('continent', 'lakes'), 'Lake district has more lakes');
  assert.ok(avg('canyonlands', 'steepNearRiver') > avg('lowlands', 'steepNearRiver') * 2, 'Canyonlands has steeper river banks');
});
