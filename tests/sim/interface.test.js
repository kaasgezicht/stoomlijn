// The interface's pixel art (PLAN §49): icons, plates and the style sheets' rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T as TEXT } from '../../ui/strings.js';
import { readFileSync, readdirSync } from 'node:fs';
import { ART, ICONS } from '../../ui/icons.js';
import { paint, rim, mirror, toSvg, INK } from '../../ui/pixelart.js';
import { skin, FACES } from '../../ui/skin.js';

const css = ['style.css', 'ui/skin.css'].map(f => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')).join('\n');

test('every icon is a 16 x 16 picture with a rim, and no two tools look the same', () => {
  for (const [k, g] of Object.entries(ART)) {
    assert.ok(g.length === 16 && g.every(r => r.length === 16), k);
    assert.ok(g.flat().filter(c => c !== '.').length > 20, `${k} is not empty`);
    assert.ok(g.flat().every(c => c === '.' || c === '#' || INK[c]), `${k}: only colours of the palette`);
  }
  const bar = ['pieces', 'draw', 'route', 'template', 'halt', 'station', 'wood', 'bulk', 'depot', 'signals', 'terraform', 'demolish', 'undo', 'profile', 'cancel', 'build'];
  assert.equal(new Set(bar.map(k => ICONS[k])).size, bar.length);
});

test('every icon the interface asks for by name is there', () => {
  const dir = new URL('../../ui/', import.meta.url);
  for (const f of readdirSync(dir).filter(n => n.endsWith('.js'))) {
    const s = readFileSync(new URL(f, dir), 'utf8');
    for (const m of s.matchAll(/ICONS\.(\w+)|btn\([^,]*,\s*'([^']+)'/g)) assert.ok(ICONS[m[1] ?? m[2]], `${f}: icon ${m[1] ?? m[2]}`);
  }
});

test('strokes: shapes, rim, mirror, and a mistake is an error', () => {
  const g = paint('w R 2 2 3 1', 8);
  assert.equal(g[2].join(''), '..www...');
  assert.equal(rim(g)[1].join(''), '..###...');
  assert.equal(mirror(g)[2].join(''), '...www..');
  assert.equal(toSvg(g).match(/<path/g).length, 1);
  assert.throws(() => paint('w Q 1 2')); assert.throws(() => paint('? R 1 1 1 1')); assert.throws(() => paint('w R 1 x 1 1'));
});

test('a plate for every state, each its own, and every picture the style sheet uses is painted', () => {
  const v = skin();
  assert.equal(new Set(Object.keys(FACES).map(k => v[`--${k}`])).size, Object.keys(FACES).length);
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(name in v || css.includes(`${name}:`), `${name} is set`);
});

test('lettering on a plate stands out from it (contrast 4.5, off: 3)', () => {
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  for (const [k, c] of Object.entries(FACES)) {
    const [a, b] = [lum(c.f), lum(c.ink)].sort((x, y) => y - x), r = (a + 0.05) / (b + 0.05);
    assert.ok(r >= (k === 'off' ? 3 : 4.5), `${k}: ${r.toFixed(1)}`);
  }
});

test('buttons keep their size when pressed or chosen: the frame moves, its height does not change', () => {
  const rule = css.match(/border-width: 8px 6px 4px/g);
  assert.ok(rule.length >= 2);
  assert.ok(!/(^|\n)button[^{]*\{[^}]*border-radius: [1-9]/.test(css), 'no round buttons');
});

test('the brief amount for a narrow phone: millions only, never rounded up', () => {
  assert.deepEqual([0, 999999, 1e6, 98765432, 1999999, -2500000].map(TEXT.moneyBrief), ['', '', '£1.00M', '£98.76M', '£1.99M', '−£2.50M']);
});
