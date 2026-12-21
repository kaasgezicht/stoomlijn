// Sites (B3): villages, industries, farms and scenery from the generator follow their rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, siteCounts } from '../../sim/gen/index.js';
import { defaultGen, normGen, GEN_VERSION, PRESETS } from '../../sim/gen/params.js';
import { INDUSTRY_TYPES, INDUSTRIES } from '../../sim/gen/industry.js';
import { FLAG, GROUND } from '../../sim/map.js';

const gen = o => ({ ...defaultGen(), ...o });
const maps = ['s1', 's2', 's3'].map(s => generate(256, s));

const none = { workshops: 0, coalmines: 0, ironmines: 0, factories: 0 };

test('slider counts: none at 0, a minimum on small maps, more on big ones and higher values', () => {
  assert.deepEqual(siteCounts(2048, gen({})), { villages: 40, industries: 6, workshops: 6, coalmines: 6, ironmines: 6, factories: 6 });
  assert.deepEqual(siteCounts(2048, gen({ villages: 10, industries: 10 })), { villages: 80, industries: 12, workshops: 6, coalmines: 6, ironmines: 6, factories: 6 });
  assert.deepEqual(siteCounts(256, gen({ villages: 1, industries: 1 })), { villages: 4, industries: 1, workshops: 1, coalmines: 1, ironmines: 1, factories: 1 });
  assert.deepEqual(siteCounts(1024, gen({ villages: 0, industries: 0, ...none })), { villages: 0, industries: 0, ...none });
  const m = generate(256, 's1', gen({ villages: 0, industries: 0, ...none }));
  assert.equal(m.objects.length, 0, 'no buildings with both sliders at 0');
  assert.equal(m.sites.villages.length + m.sites.industries.length + m.sites.farms.length, 0);
  assert.equal(normGen({ ...defaultGen(), villages: undefined, industries: undefined }).villages, 5, 'older settings get the middle value');
});

test('the same seed gives the same sites; another seed others', () => {
  const a = generate(128, 'same'), b = generate(128, 'same');
  assert.deepEqual(a.objects, b.objects);
  assert.deepEqual(a.sites, b.sites);
  assert.notDeepEqual(JSON.stringify(a.sites), JSON.stringify(generate(128, 'other').sites));
});

test('buildings do not overlap, stand on site tiles, and keep trees and rocks off', () => {
  for (const m of maps) {
    const owner = new Int32Array(m.w * m.h).fill(-1);
    for (const o of m.objects) {
      assert.ok(o.x >= 0 && o.y >= 0 && o.x + o.w <= m.w && o.y + o.h <= m.h, `object ${o.id} inside the map`);
      for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) {
        const t = (o.y + j) * m.w + o.x + i;
        if (o.kind !== 'fence') { assert.equal(owner[t], -1, `${o.kind} ${o.id} overlaps object ${owner[t]}`); owner[t] = o.id; }
        assert.ok(m.flags[t] & FLAG.site, `${o.kind} on a site tile`);
      }
    }
    for (let t = 0; t < m.w * m.h; t++) if (m.flags[t] & FLAG.site) assert.equal(m.flags[t] & (FLAG.treeMask | FLAG.rockMask), 0, 'no trees or rocks on sites');
  }
});

test('industries: flat yard at one level, a clear track row along the near side, open track ends', () => {
  for (const m of maps) {
    assert.deepEqual(Object.keys(m.genInfo.industries).sort(), [...INDUSTRY_TYPES].sort());
    for (const s of m.sites.industries) {
      const d = INDUSTRIES[s.type];
      assert.deepEqual(s.rot ? [s.w, s.h] : [s.h, s.w], [d.depth, d.len], `${s.type} footprint`);
      for (let y = s.y; y <= s.y + s.h; y++) for (let x = s.x; x <= s.x + s.w; x++) assert.equal(m.corner(x, y), s.z, `${s.type} yard is level`);
      const [x0, y0, x1, y1] = s.track;
      assert.ok(s.rot ? x0 === s.x + s.w - 1 && x1 === x0 : y0 === s.y + s.h - 1 && y1 === y0, 'track row on the near side');
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const f = m.flagsAt(x, y);
        assert.ok(!(f & FLAG.built) && (f & FLAG.site) && m.groundAt(x, y) === GROUND.yard, 'track row is clear yard');
      }
      const beyond = s.rot ? [[x0, y0 - 1], [x1, y1 + 1]] : [[x0 - 1, y0], [x1 + 1, y1]];
      for (const [x, y] of beyond) assert.ok(!(m.flagsAt(x, y) & FLAG.water), 'the track can leave the site over land');
    }
  }
});

test('ground rules hold where they did not need relaxing', () => {
  let checked = 0;
  for (const seed of ['r1', 'r2']) {
    const m = generate(512, seed, { v: GEN_VERSION, ...PRESETS.alpine });
    for (const s of m.sites.industries) {
      if (s.type === 'sawmill' && m.genInfo.relaxed === 0) {
        let trees = 0, n = 0;
        for (let y = s.y - 10; y < s.y + s.h + 10; y++) for (let x = s.x - 10; x < s.x + s.w + 10; x++) { n++; if (m.inside(x, y) && (m.flagsAt(x, y) & FLAG.treeMask)) trees++; }
        assert.ok(trees / n >= 0.2, `sawmill by a forest (${(trees / n).toFixed(2)})`); checked++;
      }
      if (s.type === 'ironmine' && m.genInfo.relaxed === 0) {   // land behind the machinery rises
        const bx = s.rot ? s.x - 3 : s.x + (s.w >> 1), by = s.rot ? s.y + (s.h >> 1) : s.y - 3;
        assert.ok(m.corner(bx, by) > s.z, `iron mine against a hillside (${m.corner(bx, by)} > ${s.z})`); checked++;
      }
      if (s.type === 'workshop' || s.type === 'factory') {
        const d = Math.min(...m.sites.villages.map(v => Math.hypot(v.cx - s.x - s.w / 2, v.cy - s.y - s.h / 2)));
        assert.ok(d <= 120, `${s.type} near a village (${d.toFixed(0)} tiles)`); checked++;
      }
    }
  }
  assert.ok(checked >= 4, `rules checked on ${checked} sites`);
});

test('villages: lanes, plots beside them, a hamlet of level cottages facing a lane', () => {
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (const m of maps) {
    assert.ok(m.sites.villages.length >= 4, 'at least 4 villages');
    for (const v of m.sites.villages) {
      assert.ok(v.built >= 3, `a hamlet (${v.built} cottages)`);
      for (let k = 0; k < v.plots.length; k += 3) {
        const [x, y, r] = v.plots.slice(k, k + 3);
        assert.equal(m.groundAt(x + D[r][0], y + D[r][1]), GROUND.lane, 'a plot faces a lane');
      }
    }
    for (const o of m.objects.filter(o => o.kind === 'cottage')) {
      assert.deepEqual(m.tileCorners(o.x, o.y), [o.z, o.z, o.z, o.z], 'cottage plot is level');
      assert.equal(m.groundAt(o.x + D[o.rot][0], o.y + D[o.rot][1]), GROUND.lane, 'cottage door faces the lane');
    }
  }
});

test('scenery: farms with fields and pastures, ponds of water, rocks only on dry gentle land', () => {
  let farms = 0, fields = 0, pastures = 0, rocks = 0;
  for (const m of maps) {
    farms += m.sites.farms.length; pastures += m.sites.pastures.length;
    for (const [x, y, w, h] of m.sites.ponds) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) assert.ok(m.flagsAt(x + i, y + j) & FLAG.water, 'ducks swim on water');
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const g = m.groundAt(x, y), f = m.flagsAt(x, y);
      if (g === GROUND.wheat || g === GROUND.plough) fields++;
      if (f & FLAG.rockMask) { rocks++; const [lo, hi] = m.tileRange(x, y); assert.ok(!(f & FLAG.water) && hi - lo < 2 && lo > 0, `rock on water or cliff at ${x},${y}`); }
    }
  }
  assert.ok(farms >= 6 && fields > 50 && pastures >= 3 && rocks > 50, JSON.stringify({ farms, fields, pastures, rocks }));
});
