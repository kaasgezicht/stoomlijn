// Counting the rail survey's cases by verdict, fault and refusal (PLAN §82.1): for tools/rails.js and the tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as cases from './railcases.js';
import * as maps from './railmaps.js';
import { ends } from './railends.js';
import { FAULTS, SAYS } from './railjudge.js';

const pickOf = (from, names) => Object.fromEntries(names.map(k => [k, from[k]]));
/** The groups of cases by name. */
export const GROUPS = { ...pickOf(cases, ['turns', 'pairs', 'chains', 'rivers', 'hills', 'banks', 'stations', 'joints', 'layouts']), ...pickOf(maps, ['walks', 'strokes', 'routes', 'yards']), ends };

/** All cases of a group: { count, faults (name -> times), codes (verdict, fault, refusal -> times), cases (fault -> the first 40 in words) }. */
export function survey(group, { few = false } = {}) {
  const t = performance.now(), count = { cases: 0, built: 0, right: 0, wrong: 0, untrue: 0, 'no advice': 0, s: 0 }, faults = {}, codes = {}, words = {};
  for (const c of GROUPS[group]({ few })) {
    count.cases++; count[c.verdict]++;
    const why = c.codes ? c.codes.split('+') : [], key = `${c.verdict} ${c.fault || '-'} ${c.codes}`;
    if (why.some(k => SAYS[k] && !SAYS[k][0])) count.untrue++;
    if (why.some(k => SAYS[k] && !SAYS[k][1])) count['no advice']++;
    codes[key] = (codes[key] || 0) + 1;
    if (c.fault) { faults[c.fault] = (faults[c.fault] || 0) + 1; const w = words[c.fault] ||= []; if (w.length < 40) w.push(`${c.what} -> ${c.codes || 'not as asked'}`); }
  }
  count.s = +((performance.now() - t) / 1000).toFixed(1);
  return { count, faults, codes, cases: words };
}

/** The test of a group against its record. */
export function holds(group, was) {
  test(`rails, ${group}: ${was.cases} cases, no fault more often than before`, () => {
    const { count, faults, cases: words } = survey(group, { few: true });
    assert.equal(count.cases, was.cases, 'the same cases (else look why, then record)');
    for (const [k, n] of Object.entries(faults)) {
      assert.ok(FAULTS[k], `a fault without a name: ${k}`);
      assert.ok(n <= (was.faults[k] || 0), `${k}: ${n} times, was ${was.faults[k] || 0}; such as ${words[k].slice(0, 3).join('; ')}`);
    }
    assert.ok(count.built >= was.built, `${count.built} built, was ${was.built}`);
    for (const k of ['untrue', 'no advice']) assert.ok(count[k] <= was[k], `${k}: ${count[k]}, was ${was[k]}`);
  });
}
