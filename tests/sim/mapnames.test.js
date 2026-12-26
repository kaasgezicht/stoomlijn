// Names of the works and names on the map (Q3, PLAN §114): unique, the same for a seed, after the place; none over another on any screen or map.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nameWorks, landAround } from '../../sim/gen/worksnames.js';
import { NAMES } from '../../sim/data.js';
import { Rng } from '../../sim/rng.js';
import { World } from '../../sim/world.js';
import { flatWorld } from './layouts.js';
import { layPath } from '../../sim/track/lay.js';
import { placeNames, MapNames } from '../../render/mapnames.js';
import { RailMap } from '../../render/railmap.js';
import { marksOf } from '../../render/mapview.js';
import { Camera } from '../../render/camera.js';
import { search } from '../../ui/find.js';

const PHONE = [390, 780], DESK = [1280, 800], noun = i => NAMES.industries[i.type];

test('100 worlds: every works has a name of its own, after its place, and the same again for the seed', () => {
  let village = 0, land = 0, side = 0;
  for (let k = 0; k < 100; k++) {
    const { map } = new World(`names ${k}`, { size: 256 }), { villages, industries } = map.sites, names = industries.map(i => i.name); assert.equal(new Set([...names, ...villages.map(v => v.name)]).size, names.length + villages.length, `${k}: ${names}`);
    for (const i of industries) {
      assert.ok(i.name.endsWith(` ${noun(i)}`), i.name); const place = i.name.slice(0, -noun(i).length - 1), v = villages.find(q => place.endsWith(q.name));
      if (v?.name === place) village++; else if (v) side++; else { land++; const kind = Object.keys(NAMES.land).find(q => NAMES.land[q].includes(place)); if (kind && kind !== 'open') assert.ok(landAround(map, i).includes(kind), `${i.name}: ${landAround(map, i)}`); }
    }
    if (k < 5) assert.deepEqual(new World(`names ${k}`, { size: 256 }).map.sites.industries.map(i => i.name), names);
  }
  assert.ok(village > 100 && land > 30 && side > 5, `${village} after a village, ${land} after the land, ${side} after a side`);
});

test('two hundred works without villages, or all by one, still have names of their own', () => {
  const m = flatWorld('many', 256, 256).map, works = () => Array.from({ length: 200 }, (_, id) => ({ id, type: Object.keys(NAMES.industries)[id % 5], x: 10 + id % 20 * 11, y: 10 + Math.floor(id / 20) * 20, w: 8, h: 4 }));
  for (const villages of [[], [{ id: 0, name: 'Ashby', cx: 100, cy: 100 }]]) { const industries = works(); nameWorks(m, { villages, industries }, new Rng('x')); assert.equal(new Set(industries.map(i => i.name)).size, 200); }
});

test('a station at a works has its name, one there already keeps its own; Find knows it by name and by kind', () => {
  const w = flatWorld('at', 96, 96); w.map.sites = { villages: [{ id: 0, name: 'Ashby', x: 10, y: 10, w: 8, h: 8, cx: 14, cy: 14, level: 0 }], industries: [{ id: 0, type: 'coalmine', x: 40, y: 40, w: 8, h: 4, rot: 0, z: 4, track: [40, 43, 47, 43], name: 'Crow Hill Colliery' }] };
  layPath(w.track, { x: 36, y: 43, side: 2, h: 0, z: 16 }, '16S'); const s = w.stations.list.get(w.stations.add(41, 43, 4).id); assert.equal(s.name, 'Crow Hill Colliery');
  const save = w.stations.export(); save.stations[0][1] = 'Ashby Colliery'; w.stations.import(save); assert.equal(w.stations.list.get(s.id).name, 'Ashby Colliery');
  for (const q of ['crow hill', 'coal mine', 'mine near ashby']) assert.equal(search(w, q, 'works')[0]?.name, 'Crow Hill Colliery', q);
});

const clash = (a, b) => Math.abs(a.x - b.x) < a.w + b.w - 1e-9 && Math.abs(a.y - b.y) < a.h + b.h - 1e-9, wide = n => n.length * 3.6;
test('no name lies over another, a mark or a plate: phone and desktop, every size of map, all the way in', () => {
  for (const size of [256, 512, 1024, 2048]) {
    const { map } = new World('map names', { size }); let first = 0;
    for (const [W, H] of [PHONE, DESK]) {
      const cam = new Camera(map, W, H); cam.toMap(); cam.snap();
      for (const zoom of [1, 1.6, 2.5]) {
        cam.vis = cam.mapScale * zoom; const marks = marksOf(map, cam).map(m => ({ ...m, id: m.p.v ? `v${m.p.v.id}` : `i${m.p.i.id}`, name: (m.p.v || m.p.i).name, first: m.p.v ? 1 : 0 }));
        const plates = marks.slice(0, 3).map(m => ({ x: m.x + 14, y: m.y, w: 8, h: 6 })), out = placeNames(marks, plates, wide, cam); assert.ok(out.length > 0 || !marks.length, `${size} ${W} ${zoom}`);
        out.forEach((a, i) => { for (const b of out.slice(i + 1)) assert.ok(!clash(a, b), `${a.name} over ${b.name}`); for (const b of [...plates, ...marks]) assert.ok(b.id === a.id || !clash(a, b), `${a.name} over a mark`); assert.ok(a.x - a.w > -3 && a.x + a.w < W + 3); });
        if (W === 1280 && zoom === 1) first = out.length;
      }
    }
    assert.ok(first >= 4, `${size}: ${first} names on a desktop's map`);
  }
});

test('where there is room for one only, the one with a station has it; a name stays on its side while the view moves', () => {
  const mark = (id, x, y, first) => ({ id, name: id, x, y, w: 5, h: 5, first }), size = { W: 102, H: 36 };
  for (const [a, b] of [[10, 0], [0, 10]]) assert.deepEqual(placeNames([mark('a', 50, 12, a), mark('b', 50, 24, b)], [], () => 20, size).map(o => o.id), [a ? 'a' : 'b']);
  const m = mark('a', 100, 100, 0), box = { x: 125, y: 100, w: 8, h: 8 }, big = { W: 300, H: 200 }, one = placeNames([m], [box], () => 20, big)[0]; assert.equal(one.way, 1, 'left, as the right is taken');
  assert.equal(placeNames([m], [], () => 20, big, new Map([['a', 1]]))[0].way, 1, 'and it stays there');
  const rails = new RailMap(); rails.segs = [[110, 60, 150, 140]]; assert.equal(placeNames([m], [], () => 20, big, new Map(), b => rails.crosses(b))[0].way, 1, 'it leaves a line in sight where it can');
  rails.segs = [[0, 100, 300, 100], [100, 0, 100, 200]]; for (const keep of [false, true]) assert.equal(placeNames([{ ...m, keep }], [], () => 20, big, new Map(), b => rails.crosses(b)).length, +keep, 'where it can not: only for a place with a station');
  assert.ok(!rails.crosses({ x: 60, y: 60, w: 30, h: 30 }) && rails.crosses({ x: 80, y: 60, w: 30, h: 30 }));
  assert.deepEqual([0.05, 0.25, 0.4, 1].map(MapNames.alpha), [1, 1, 0, 0]);
});
