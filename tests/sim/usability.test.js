// Finding things and reading back (M1, PLAN §97): the player's places in the save, search, the message log, the page of keys;
// the colours that must be told apart, seen through colour-blind eyes; all words in the strings files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { World } from '../../sim/world.js';
import { readSave } from '../../sim/save.js';
import { PLACES_MOST } from '../../sim/bookmarks.js';
import { layPath } from '../../sim/track/lay.js';
import { search, listAll, nearest } from '../../ui/find.js';
import { Messages } from '../../ui/messages.js';
import { T } from '../../ui/strings.js';
import { WEAR_COLOURS } from '../../render/wearline.js';
import { BLOCK_COLOURS, BUSY } from '../../render/signals.js';
import { SHARED } from '../../render/routeline.js';
import { GOLD } from '../../render/marks.js';
import { PLACES, SHAPES } from '../../render/places.js';
import { RAIL, TRAIN, STATION, DEPOT } from '../../render/railmap.js';

const world = () => new World('find', { size: 256 });

test('own places are saved with the game; an older save has none; a damaged one is refused', () => {
  const w = world(), h = w.hash(); assert.ok(w.bookmarks.add('  My bridge ', 40.7, 50.2)); assert.deepEqual(w.bookmarks.list, [{ name: 'My bridge', x: 40, y: 50 }]);
  assert.ok(!w.bookmarks.add('  ', 5, 5) && !w.bookmarks.add('off', -1, 5) && !w.bookmarks.add('off', 5, 999)); assert.equal(w.hash(), h, 'they change nothing in the game');
  const s = JSON.parse(JSON.stringify(w.toSave())); assert.deepEqual(World.fromSave(structuredClone(s)).bookmarks.list, w.bookmarks.list);
  const old = structuredClone(s); old.v = 36; delete old.game.places; assert.deepEqual(World.fromSave(old).bookmarks.list, []);
  const bad = structuredClone(s); bad.game.places = [['x', 9999, 2]]; assert.throws(() => World.fromSave(bad), /places are damaged/); delete bad.game.places; assert.throws(() => readSave(bad));
  while (w.bookmarks.add('again', 1, 1)); assert.equal(w.bookmarks.list.length, PLACES_MOST); assert.ok(w.bookmarks.remove(0) && !w.bookmarks.remove(99) && w.bookmarks.list[0].name === 'again');
});

test('search finds trains, stations, villages, works and own places by name or kind', () => {
  const w = world(), v = w.map.sites.villages; v[0].name = 'Órford'; v[1].name = 'Little Orford'; w.bookmarks.add('Orford viaduct', 20, 20);
  const all = listAll(w); assert.equal(all.length, v.length + w.map.sites.industries.length + 1); assert.ok(all.every(h => w.map.inside(h.x, h.y) && h.name && h.sub));
  const r = search(w, 'orford').map(h => h.name); assert.deepEqual(r.slice(0, 3), ['Orford viaduct', 'Órford', 'Little Orford'], 'accents do not matter, names that begin with it first');
  assert.deepEqual(search(w, 'little orf', 'villages').map(h => h.name), ['Little Orford']); assert.equal(search(w, 'orford', 'trains').length, 0);
  const i = w.map.sites.industries[0], n = nearest(w, i.x + i.w / 2, i.y + i.h / 2).v.name, f = search(w, `${T.find.works[i.type]} ${n}`)[0]; assert.ok(f && Math.abs(f.x - i.x) <= i.w && f.group === 'works', 'a works by its kind and the village near it');
  assert.equal(search(w, 'zzz').length, 0);
});

test('stations and trains can be found where they are', () => {
  const w = world(), m = w.map; for (let y = 95; y <= 110; y++) for (let x = 30; x <= 90; x++) { m.setCorner(x, y, 5); m.setFlags(x, y, 0); m.setGround(x, y, 0); } m.sites.villages.length = 0;
  layPath(w.track, { x: 40, y: 100, side: 2, h: 0, z: 20 }, '30S'); const d = w.stations.addDepot(40, 100), s = w.stations.add(55, 100, 4); assert.ok(d && s); const t = w.trains.buy(d.id, 'tank', ['coach']); assert.ok(!t.why); for (let i = 0; i < 80; i++) w.step();
  const st = listAll(w, 'stations')[0], tr = listAll(w, 'trains')[0]; assert.ok(Math.abs(st.x - 57) <= 2 && st.y === 100, `${st.x},${st.y}`); assert.ok(tr.y === 100 && tr.x >= 40 && tr.x < 70);
});

test('the log keeps what was shown, counts what comes back, and mixes it with the news', () => {
  const w = world(), g = new Messages(); let went = 0; w.news.add('grew', 'Ashby', [4, 4], 2); w.tick = 50; g.add(w, 'Not enough money'); w.tick = 60; g.add(w, 'Train 1 waits', () => went++); w.tick = 70; g.add(w, 'Not enough money');
  const rows = g.rows(w); assert.deepEqual(rows.map(r => r.text || 'news'), ['Not enough money', 'Train 1 waits', 'news']); assert.equal(rows[0].times, 2);
  assert.deepEqual(g.rows(w, 'trouble').map(r => r.text), ['Train 1 waits']); assert.equal(g.rows(w, 'news').length, 1); g.tap(rows[1].n); assert.equal(went, 1);
  for (let i = 0; i < 200; i++) g.add(w, `line ${i}`); assert.equal(g.rows(w).length, 61); assert.match(g.html(w, 'all'), /line 199/); assert.ok(!/<b>x/.test((g.add(w, '<b>x'), g.html(w, 'all'))), 'shown as text');
  const w2 = world(); assert.equal(g.rows(w2).length, 0, 'another game does not see them'); g.add(w2, 'hello'); assert.equal(g.rows(w2).length, 1);
});

// how a colour looks with red, green or blue cones missing (Machado, Oliveira and Fernandes 2009, full strength), and how far two are apart (OKLab x 100)
const EYES = { all: [1, 0, 0, 0, 1, 0, 0, 0, 1], protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998], deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881], tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039] };
const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), seen = (hex, m) => { const c = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16) / 255)); return [0, 3, 6].map(i => m[i] * c[0] + m[i + 1] * c[1] + m[i + 2] * c[2]); };
const lab = ([r, g, b]) => { const q = x => Math.cbrt(Math.max(0, x)), l = q(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = q(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = q(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const apart = (a, b, eye) => { const p = lab(seen(a, EYES[eye])), q = lab(seen(b, EYES[eye])); return 100 * Math.hypot(...p.map((v, i) => v - q[i])); };

test('lines that differ only in colour can be told apart by colour-blind eyes', () => {
  for (const [what, set] of Object.entries({ wear: WEAR_COLOURS, railway: [RAIL, TRAIN, STATION, DEPOT], blocks: [...BLOCK_COLOURS, BUSY], route: [GOLD, SHARED] })) for (const eye of Object.keys(EYES))
    set.forEach((a, i) => set.slice(i + 1).forEach(b => assert.ok(apart(a, b, eye) >= 12, `${what}: ${a} and ${b} to ${eye}: ${apart(a, b, eye).toFixed(1)}`)));
  const light = WEAR_COLOURS.map(c => lab(seen(c, EYES.all))[0]); assert.ok(light.every((v, i) => !i || v < light[i - 1] - 0.05), 'the more worn, the darker');
});

test('every kind of place on the map has a shape of its own', () => {
  const kinds = Object.keys(PLACES), cells = k => SHAPES[k].join(''); assert.deepEqual(Object.keys(SHAPES), kinds);
  kinds.forEach((a, i) => { assert.ok(SHAPES[a].every(r => r.length === 7) && SHAPES[a].length === 7); for (const b of kinds.slice(i + 1)) { const d = [...cells(a)].filter((c, j) => c !== cells(b)[j]).length; assert.ok(d >= 6, `${a} and ${b} differ in ${d} cells`); } });
});

test('what the player reads stands in the strings files', () => {
  const at = new URL('../../', import.meta.url), found = [];
  for (const dir of ['ui', 'render', 'core', '.']) for (const f of readdirSync(new URL(`${dir}/`, at))) {
    if (!f.endsWith('.js') || /^strings|^parts\.js/.test(f)) continue;
    readFileSync(new URL(`${dir}/${f}`, at), 'utf8').split('\n').forEach((line, i) => {
      const code = line.replace(/(^|[^:'"`])\/\/.*$/, '$1').replace(/^\s*\*.*|\/\*.*?\*\//g, '');
      for (const m of code.matchAll(/>\s*([A-Z]?[a-z]{2,}(?: [a-z]+)+)[.<…:]|(?:title|placeholder|aria-label)="([A-Za-z][a-z]+[^"$]*)"|(?:notice|alert|confirm|prompt)\(\s*['"`]([A-Z][^'"`]*)/g)) found.push(`${dir}/${f}:${i + 1} ${m[0]}`);
    });
  }
  assert.deepEqual(found, []);
});
