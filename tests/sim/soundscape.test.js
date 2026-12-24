// The sounds of the land and the music (PLAN §96): made by arithmetic, heard where they belong, never more at once than allowed, silent when they should be.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { NAMES, LOOPS, make, isLoop, RATE } = await import('../../core/synth.js');
const { compose } = await import('../../core/tune.js');
const { scapeOf, landIn } = await import('../../core/soundscape.js');
const { Ambience, MOST } = await import('../../core/ambience.js');
const { World } = await import('../../sim/world.js');
const { looksOf } = await import('../../sim/weather.js');
const { herds } = await import('../../render/animals.js');
const { busy } = await import('../../render/villagers.js');
const { FLAG } = await import('../../sim/map.js');

const world = new World('wild', { size: 256 }), map = world.map, beasts = herds(map); while (busy(world.seed, world.tick) < 0.9) world.tick += 50;
const at = (x, y, vis = 1, isMap = false) => ({ x: (x - y) * 16, y: (x + y) * 8 - map.corner(Math.floor(x), Math.floor(y)) * 8, vis, isMap, W: 800, H: 600 });
const view = (cam, o = {}) => ({ cam, hour: 12, stage: 8, herd: beasts, ...o }), rate = (s, n) => s.calls.filter(c => c.name === n).reduce((t, c) => t + c.rate * c.gain, 0);
const v = map.sites.villages[0], village = at(v.cx, v.cy);

test('every sound is made: the same each time, in range, no silence, loops without a click where they wrap', () => {
  for (const n of NAMES) { const a = make(n); let sum = 0, most = 0, step = 0; for (let i = 0; i < a.length; i++) { assert.ok(Math.abs(a[i]) <= 1, n); sum += a[i] ** 2; most = Math.max(most, Math.abs(a[i])); if (i) step = Math.max(step, Math.abs(a[i] - a[i - 1])); }
    assert.ok(most > 0.6 && Math.sqrt(sum / a.length) > 0.04, n); if (isLoop(n)) assert.ok(Math.abs(a[0] - a[a.length - 1]) <= step, `${n} wraps`); else assert.ok(Math.abs(a[a.length - 1]) < 0.03, `${n} dies away`); }
  assert.deepEqual(make('robin'), make('robin')); assert.ok(NAMES.reduce((t, n) => t + make(n).length * 4, 0) < 12e6, 'under 12 MB in all'); assert.equal(RATE, 22050); assert.ok(Object.keys(LOOPS).length > 10);
});

test('music: pieces of a minute or two, in one key, on the chord at each bar, ending at home; the same number gives the same piece', () => {
  assert.deepEqual(compose(7), compose(7)); assert.notDeepEqual(compose(7).notes, compose(8).notes);
  for (let s = 0; s < 200; s++) {
    const p = compose(s, s % 3 === 0), scale = p.minor ? [0, 2, 3, 5, 7, 8, 10, 11] : [0, 2, 4, 5, 7, 9, 11]; assert.ok(p.length > 40 && p.length < 150, `${s}: ${p.length} s`);
    for (const n of p.notes) { assert.ok(n.m >= 28 && n.m <= 92, `${s}: ${n.m}`); assert.ok(scale.includes(((n.m - p.key) % 12 + 12) % 12), `${s}: ${n.m} is outside the key`); assert.ok(n.t >= 0 && n.d > 0 && n.t < p.length && n.v > 0 && n.v < 1); }
    const end = p.notes.reduce((a, b) => (b.t > a.t ? b : a)); assert.equal((end.m - p.key) % 12, 0, 'it ends on the home note');
    let busiest = 0; for (const n of p.notes) busiest = Math.max(busiest, p.notes.filter(q => q.t <= n.t && q.t + q.d + 0.8 > n.t).length); assert.ok(busiest <= MOST.notes, `${s}: ${busiest} strings at once`);
  }
});

test('the land: water, woods and villages are heard where they are, softer from far and all but silent on the map', () => {
  let river = null, lake = null; for (let y = 10; y < 246; y++) for (let x = 10; x < 246; x++) { const f = map.flagsAt(x, y); if (f & FLAG.river) river ||= [x, y]; if (f & FLAG.lake) lake ||= [x, y]; }
  assert.ok(landIn(map, at(...river)).river > 0); if (lake) assert.ok(scapeOf(world, view(at(...lake))).loops.lake || landIn(map, at(...lake)).lake > 0); assert.ok(scapeOf(world, view(at(...river))).loops.stream);
  const near = scapeOf(world, view(village)), far = scapeOf(world, view({ ...village, vis: 0.25 })), high = scapeOf(world, view({ ...village, vis: 0.05, isMap: true })); assert.ok(near.loops.crowd.gain > (far.loops.crowd?.gain ?? 0));
  for (const l of Object.values(high.loops)) assert.ok(l.gain < 0.03); assert.ok(high.calls.every(c => c.gain < 0.02));
});

test('hours, seasons and weather: birds by day, owls and crickets by night, no crickets in winter, rain, wind and thunder', () => {
  const h = (hour, o) => scapeOf(world, view(village, { hour, ...o })); assert.ok(rate(h(7), 'blackbird') > rate(h(12), 'blackbird') && rate(h(12), 'tit') > 0); assert.equal(rate(h(23), 'tit'), 0); assert.ok(rate(h(23), 'owl') > 0 && rate(h(12), 'owl') === 0);
  assert.ok(h(23).loops.crickets && !h(23, { stage: 20 }).loops.crickets && !h(12).loops.crickets); assert.ok(rate(h(12, { stage: 20 }), 'blackbird') < rate(h(12), 'blackbird') / 2);
  const rain = { ...looksOf('rain') }; assert.ok(h(12, { weather: rain }).loops.rain.gain > 0.2 && !h(12).loops.rain); assert.ok(h(12, { weather: rain }).loops.wind.gain > h(12).loops.wind.gain); assert.ok(rate(h(12, { weather: rain }), 'tit') < rate(h(12), 'tit')); assert.ok(rate(h(12, { weather: { ...rain, rain: 1, wind: 1 } }), 'thunder') > 0);
});

test('animals call from their ground, the church rings at eight, twelve and six, a signal clanks when its arm moves', () => {
  for (const k of ['cow', 'hen']) { const a = beasts.find(b => b.kind === k); assert.ok(scapeOf(world, view(at((a.zone[0] + a.zone[2]) / 32, (a.zone[1] + a.zone[3]) / 32))).calls.some(c => c.name === k && c.gain > 0.1), k); }
  const w = new World('wild', { size: 256 }), was = w.map.objectsIn.bind(w.map); w.map.objectsIn = (x, y, ...a) => [...was(x, y, ...a).filter(o => o.kind !== 'church'), ...(x === v.x && y === v.y ? [{ kind: 'church' }] : [])]; const eleven = scapeOf(w, view(village, { hour: 11.98 })), noon = scapeOf(w, view(village, { hour: 12.01 }), eleven);
  assert.equal(noon.now.filter(c => c.name === 'bell').length, 6); assert.equal(scapeOf(w, view(village, { hour: 12.05 }), noon).now.length, 0, 'once');
  let go = false; w.signals.list.set('s', { x: Math.floor(v.cx), y: Math.floor(v.cy) }); w.signals.shows = () => ({ go }); const red = scapeOf(w, view(village)); go = true; const green = scapeOf(w, view(village), red); assert.ok(green.now.some(c => c.name === 'clank')); assert.ok(!scapeOf(w, view(village), green).now.length); w.signals.list.delete('s');
});

test('works are heard while they work, and stand still in a paused game; listening changes nothing', () => {
  const before = world.hash(); for (const site of map.sites.industries) { const ind = world.industries.get(site.id), cam = at(site.x + site.w / 2, site.y + site.h / 2); if (!['coalmine', 'ironmine', 'factory'].includes(site.type)) continue; const p = ind.prog; ind.prog = 0.5; const name = site.type === 'factory' ? 'furnace' : 'winding'; assert.ok(scapeOf(world, view(cam)).loops[name]?.gain > 0.2, site.type); assert.ok(!scapeOf(world, view(cam, { paused: true })).loops[name]); ind.prog = p; }
  assert.equal(world.hash(), before);
});

/** An audio context that only counts: what plays between start and stop. */
function fake() {
  const ctx = { currentTime: 0, state: 'running', most: 0, live: new Set(), destination: {} }, param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; }, setValueAtTime(v) { this.value = v; } }), node = more => ({ connect(n) { return n; }, disconnect() {}, ...more });
  ctx.createGain = () => node({ gain: param() }); ctx.createStereoPanner = () => node({ pan: param() }); ctx.createBuffer = (c, n, r) => ({ duration: n / r, getChannelData: () => new Float32Array(n) });
  ctx.createBufferSource = () => node({ playbackRate: param(), start(t) { this.from = t; this.end = this.loop ? Infinity : t + this.buffer.duration / (this.playbackRate.value || 1); ctx.live.add(this); }, stop(t) { this.end = Math.min(this.end, t); } });
  ctx.go = dt => { ctx.currentTime += dt; for (const s of [...ctx.live]) if (s.end <= ctx.currentTime) { ctx.live.delete(s); s.onended?.(); } ctx.most = Math.max(ctx.most, ctx.live.size); }; return ctx;
}
function player(settings = {}) { const ctx = fake(), a = new Ambience({ ctx, buses: { world: {}, music: {}, trains: {} } }, settings); a.load = () => {}; for (const n of NAMES) a.take(n, new Float32Array(isLoop(n) ? RATE * 3 : RATE * 2), RATE, isLoop(n)); let s = 1; a.random = () => (s = (s * 16807) % 2147483647) / 2147483647; return { ctx, a }; }

test('never more sounds at once than MOST, however much there is to hear, and everything stops outside a game, when off and at volume 0', () => {
  const s = {}, { ctx, a } = player(s), loud = { cam: village, hour: 12, stage: 5, herd: Array.from({ length: 60 }, (_, i) => ({ ...beasts[i % beasts.length], zone: [v.cx * 16 + i, v.cy * 16, v.cx * 16 + 9, v.cy * 16 + 9] })), weather: { ...looksOf('rain'), rain: 1, wind: 1 } }, on = [];
  for (let i = 0; i < 6000; i++) { a.update(world, () => loud); ctx.go(1 / 30); assert.ok(a.loops.size <= MOST.loops && a.live.calls <= MOST.calls && a.live.notes <= MOST.notes); on.push(ctx.live.size); }
  assert.ok(ctx.most > 8 && ctx.most <= MOST.loops + MOST.calls + MOST.notes, `${ctx.most} at once`); assert.ok(a.played.length > 20); assert.ok(on.some(n => n > 0));
  const quiet = (what, set, w = world) => { Object.assign(s, set); for (let i = 0; i < 400; i++) { a.update(w, () => loud); ctx.go(1 / 30); } assert.equal(ctx.live.size, 0, what); Object.assign(s, { sound: true, volume: 70, volWorld: 80, volMusic: 50 }); for (let i = 0; i < 60; i++) { a.update(world, () => loud); ctx.go(1 / 30); } assert.ok(ctx.live.size > 0, `${what}: and back`); };
  quiet('off', { sound: false }); quiet('volume 0', { volume: 0 }); quiet('both parts at 0', { volWorld: 0, volMusic: 0 }); quiet('no game', {}, null);
  ctx.state = 'suspended'; const n = a.played.length, t = a.at; a.update(world, () => { throw new Error('looked while asleep'); }); assert.equal(a.at, t); assert.equal(a.played.length, n, 'a hidden tab: nothing is even looked at');
});
