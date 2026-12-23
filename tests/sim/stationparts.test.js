// Stations and depots in the detailed style (PLAN §76): every part at every size, seams between tiles, what stands where, and
// how they come on the screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { STATIONS, partOf, boardOf } = await import('../../models/stations/index.js');
const { nameLines } = await import('../../models/stations/platform.js');
const { makeSprite, turnsOf } = await import('../../render/finemake.js');
const { partSprite } = await import('../../render/atlas.js');
const { stationPart, signature, drawParts } = await import('../../render/stationparts.js');
const { stationSprites } = await import('../../render/stations.js');
const { FineSprites } = await import('../../render/finesprites.js');
const { Frame } = await import('../../render/frame.js');
const { shining, shines, Light } = await import('../../render/light.js');
const { MODELS } = await import('../../models/index.js');
const { World } = await import('../../sim/world.js');
const { layPath } = await import('../../sim/track/lay.js');
const { TileMap } = await import('../../sim/map.js');

const box = (s, S) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = 0; k < s.dep.length; k++) if (s.dep[k] > -Infinity) { const x = k % s.w, y = Math.floor(k / s.w); a = Math.min(a, x); c = Math.max(c, x + 1); b = Math.min(b, y); d = Math.max(d, y + 1); } return [a + s.ox, b + s.oy, c + s.ox, d + s.oy].map(v => v / S); };

test('every part has a sprite in all its turns that fills the same place at 1x and 2x', () => {
  for (const name of [...Object.keys(STATIONS), boardOf('Mere Vale Junction')]) for (let k = 0; k < turnsOf(name, 1); k++) {
    // (a rib has fewer purlins at 1x)
    const one = makeSprite(name, k, 1), two = makeSprite(name, k, 2), a = box(one.spr, 1), b = box(two.spr, 2);
    a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= (name.startsWith('shed.rib') ? 8 : 3), `${name} ${k}: ${a} and ${b}`));
    assert.equal(!!one.ground.w, !STATIONS[name]?.glass, `${name}: glass throws no shadow`);
  }
});

test('a sample at 4x: finer still, in the same place', () => {
  for (const name of ['station.house', 'station.roof', 'depot.shed', 'footbridge.side.R']) { const a = box(makeSprite(name, 0, 2).spr, 2), b = box(makeSprite(name, 0, 4).spr, 4); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= 1.6, `${name}: ${a} and ${b}`)); }
});

test('two tiles side by side show no gap and no outline between them', () => {
  for (const [name, z] of [['station.platform', 3.4], ['station.bay', 3.4], ['station.grand.bay', 3.4]]) for (const S of [1, 2]) {
    const s = makeSprite(name, 0, S).spr, f = new Frame(80 * S, 80 * S); f.clear(0);
    for (const i of [0, 1]) f.comp(s, (24 + i * 16) * S, (50 + i * 8) * S, i * 16);
    // along the seam, on the platform: what is there is there in the middle of a tile too
    const at = (x, y) => f.FB[Math.round((50 + (x + y) / 2 - z) * S) * f.W + Math.round((24 + x - y) * S)];
    for (let y = 5.8; y < 7.8; y += 0.5) assert.ok(at(8, name.endsWith('platform') ? y : -y), `${name} at ${S}: a hole at ${y}`);
  }
});

test('they are not in the download any more, and windows, lamps and clocks shine at night', () => {
  for (const name of Object.keys(STATIONS)) assert.ok(!MODELS[name], name);
  const on = new Set(shining().filter(s => shines(s[1], 23)).map(s => s[0] >>> 0)), lit = (name, S) => makeSprite(name, 0, S).spr.col.reduce((n, c) => n + on.has(c), 0);
  for (const name of ['station.house', 'station.village.door', 'station.town.bay', 'station.junction.endL', 'station.grand.bay', 'station.grand.tower', 'depot.engines', 'station.lamp']) for (const S of [1, 2]) assert.ok(lit(name, S) >= S * 2, `${name} at ${S}: ${lit(name, S)}`);
  assert.equal(lit('station.platform', 2), 0);
});

test('a name is written on its board in at most two lines', () => {
  assert.deepEqual(nameLines('Ash Halt'), ['ASH HALT']); assert.deepEqual(nameLines('Mere Vale Junction'), ['MERE VALE', 'JUNCTION']);
  for (const n of ['', 'Ünï¢ode ★', 'Averyveryverylongstationname of the north and south']) { const l = nameLines(n); assert.ok(l.length <= 2 && l.every(q => q.length <= 13)); makeSprite(boardOf(n), 0, 2); }
  assert.ok(partOf(boardOf('x'))); assert.equal(partOf('loco.tank'), undefined);
});

function field() {
  const m = new TileMap(128, 128); m.heights.fill(6); m.setSites([], { villages: [], industries: [], farms: [], pastures: [], ponds: [] });
  const w = new World('parts', { map: m }); w.money.cash = 1e7; Object.assign(w.stores.have, { iron: 9e4, wood: 9e4, coal: 9e3 }); w.passengers.carried = 9000; for (const u of ['junction', 'grand']) w.upgrades.give(u); return w;
}
test('every class of station is put together from parts there are; platforms closed at their ends, a name on each', () => {
  const w = field(), st = w.stations;
  [['halt', 2, 0], ['station', 5, 0], ['junction', 9, 2], ['grand', 10, 2]].forEach(([cls, len, more], k) => {
    const y = 20 + k * 22; layPath(w.track, { x: 20, y, side: 2, h: 0, z: 24 }, '20S');
    const s = st.build(st.plan({ x: 23, y, x2: 22 + Math.min(8, len), y2: y, cls: k ? 'station' : 'halt', separate: true })); assert.ok(!s.why, s.why);
    if (k > 1) w.builder.upgrade(s.id); if (k > 2) w.builder.upgrade(s.id); if (s.len < len) w.builder.resize(s.id, 1, len); for (let i = 1; i <= more; i++) w.builder.addTracks(s.id, -1, i); st.rename(s.id, `Ash ${cls}`);
    const out = []; stationSprites(w, s, o => out.push(o)); const n = r => out.filter(o => r.test(o.name)).length;
    assert.equal(s.cls, cls); for (const o of out) assert.ok(partOf(o.name) && Number.isFinite(o.X + o.Y + o.Z + o.th), o.name);
    assert.equal(n(/^station\.platform$/), s.len * s.tracks.length); assert.equal(n(/^station\.cap[LR]$/), 2 * s.tracks.length); assert.ok(n(/sign:/) >= 1 && n(/sign:/) <= s.tracks.length, `${cls}: ${n(/sign:/)} boards`);
    assert.equal(n(/^station\.roof$|islandRoof$/) > 0, cls === 'station' || cls === 'junction'); assert.equal(n(/^shed\./) > 0, cls === 'grand'); if (cls === 'grand') assert.equal(n(/grand\.tower[LR]$/), 1);
    assert.equal(n(/oofCapL$/), n(/oofCapR$/));
  });
});

test('on the screen: the finest sprite there is, 2x before 4x; the still picture knows when one comes', () => {
  const sent = [], worker = { postMessage: m => sent.push(m), terminate() {} }, q = new FineSprites({ worker }), atlas = { sprite: partSprite, close: q }, o = { name: 'station.house', th: 0, X: 0, Y: 0, Z: 0 };
  worker.onmessage({ data: { ready: true } }); const a = stationPart(atlas, o, 4); assert.equal(a.S, 1);
  const give = () => { const m = sent.pop(), made = makeSprite(m.name, m.k, m.S); worker.onmessage({ data: { ...m, made, ms: 1 } }); return m.S; };
  assert.equal(give(), 2); const b = stationPart(atlas, o, 4); assert.equal(b.S, 2); assert.equal(give(), 4); const c = stationPart(atlas, o, 4); assert.equal(c.S, 4);
  assert.equal(new Set([a, b, c].map(p => signature([p]))).size, 3); assert.notEqual(signature([a]), signature([{ ...a, X: 16 }])); assert.equal(signature([{ ...a, glass: 64 }]), 0);
  assert.equal(stationPart(atlas, o, 1).S, 1); assert.equal(sent.length, 0, 'nothing is asked for at 1x');
});

test('a part throws its shadow on the land once, and on the platform it stands on', () => {
  const f = new Frame(160, 120), mask = new Uint8Array(160 * 120), land = 0xff40a060, atlas = { sprite: partSprite }; f.clear(land);
  for (let k = 0; k < f.FD.length; k++) f.FD[k] = 2 * (Math.floor(k / 160) + 0.5 - 60);
  const house = stationPart(atlas, { name: 'station.house', th: 0, X: 0, Y: 0, Z: 0 }, 1); drawParts(f, [house, { ...house }], 1, -80, -60, mask);
  const dark = f.FB.filter(c => c !== land), n = mask.reduce((a, v) => a + (v & 4 ? 1 : 0), 0); assert.ok(n > 60 && dark.length > n, `${n} in shadow`);
  const shades = new Set([...f.FB].filter((c, k) => mask[k] & 4 && f.FD[k] === Math.fround(2 * (Math.floor(k / 160) + 0.5 - 60)))); assert.equal(shades.size, 1, 'no darker where two overlap');
});

test('lamps and lit windows are seen through glass as they are, once it is dark', () => {
  const lamp = shining().find(s => shines(s[1], 23) && s[2] !== s[0])[0] >>> 0, L = new Light(), f = new Frame(2, 1), pane = { w: 2, h: 1, ox: 0, oy: 0, col: Uint32Array.of(0xffffffff, 0xffffffff), dep: Float32Array.of(5, 5) };
  const run = h => { f.clear(0xff404040, 0); f.FB[0] = lamp; const s = Light.stepOf(h); f.tint(pane, 0, 0, 0, 64, s < 0 ? null : L.shiner(s)); return [...f.FB]; };
  assert.equal(run(23)[0], lamp); assert.notEqual(run(23)[1], 0xff404040); assert.notEqual(run(12)[0], lamp);
});
