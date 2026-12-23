// Workers load their modules one by one, each after what it imports (workers/load.js): a circle of imports would wait for ever.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), read = f => readFileSync(join(ROOT, f), 'utf8');
const files = dir => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.js') ? [join(dir, e.name)] : []));
const importsOf = f => [...read(f).matchAll(/(?:import|export)\s[^'"`;]*?from\s*['"](\.{1,2}\/[^'"]+\.js)['"]/g)].map(m => relative(ROOT, resolve(ROOT, dirname(f), m[1])));

test('nothing a worker loads imports in a circle', () => {
  const entries = new Set(['core', 'render', 'ui', 'workers'].flatMap(files).flatMap(f => [...read(f).matchAll(/stampedInit\(\s*['"]\.\/([^'"]+)['"]/g)].map(m => m[1])));
  assert.ok(entries.has('sim/build/routesteps.js') && entries.size >= 3, [...entries].join());
  const done = new Set(), go = (f, way) => { assert.ok(!way.includes(f), `${[...way, f].join(' -> ')}`); if (done.has(f)) return; for (const g of importsOf(f)) go(g, [...way, f]); done.add(f); };
  for (const e of entries) go(e, []);
});
