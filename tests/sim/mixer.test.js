// The player's own sound mix (PLAN §103): each sound under exactly one slider, silent at 0, talking only close by, rivers as pink noise.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(w, h) { this.data = new Uint8ClampedArray(w * h * 4); } };
const { SOURCES, GROUPS, MIX, levelOf, sourceOf, keyOf } = await import('../../core/mixer.js');
const { NAMES, make, isLoop, RATE } = await import('../../core/synth.js');
const { talkAt } = await import('../../core/soundmix.js');
const { scapeOf } = await import('../../core/soundscape.js');
const { Ambience } = await import('../../core/ambience.js');
const { TrainAudio, FILES } = await import('../../core/audio.js');
const { Tryout } = await import('../../core/tryout.js');
const { DEFAULTS, loadSettings } = await import('../../ui/settings.js');
const { T } = await import('../../ui/strings.js');
const { World } = await import('../../sim/world.js');
const { busy } = await import('../../render/villagers.js');

const ALL = [...NAMES.filter(n => !n.startsWith('piano')), ...FILES];
/** An audio context that remembers which sounds were started, each with the gain it goes through. */
function fake() {
  const began = [], param = (value = 0) => ({ value, setTargetAtTime(v) { this.value = v; }, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime() {}, cancelScheduledValues() {} }), node = o => ({ connect(n) { this.to = n; return n; }, disconnect() {}, ...o });
  return { began, state: 'running', currentTime: 9, createGain: () => node({ gain: param(1) }), createBufferSource: () => node({ playbackRate: param(1), start() { began.push(this); this.on = true; }, stop() { assert.ok(this.on, 'started before it is stopped'); this.over = true; } }) };
}
const named = (list, of) => Object.fromEntries(list.map(name => [name, { name, duration: 2, loops: of(name) }]));
function players(settings) {
  const ctx = fake(), audio = new TrainAudio(settings); audio.ctx = ctx; audio.unlock = () => {}; audio.buses = { trains: {}, world: {}, music: {} }; audio.buf = named(FILES, () => false);
  const amb = new Ambience(audio, settings); amb.load = () => {}; amb.buf = named(NAMES, isLoop); amb.random = () => 0; return { ctx, audio, amb };
}

test('every sound but the music belongs to exactly one slider, and every slider to one group with a name', () => {
  const listed = Object.values(SOURCES).flatMap(s => s.sounds); assert.equal(new Set(listed).size, listed.length, 'none twice'); assert.deepEqual([...listed].sort(), [...ALL].sort());
  const shown = GROUPS.flatMap(([, of]) => of); assert.deepEqual([...shown].sort(), Object.keys(SOURCES).sort()); assert.equal(new Set(shown).size, shown.length);
  for (const [g, of] of GROUPS) { assert.ok(T.sounds.groups[g], g); if (of.length > 1) for (const id of of) assert.ok(T.sounds.of[id], id); }
  for (const [id, s] of Object.entries(SOURCES)) for (const [n] of s.try) assert.equal(sourceOf(n), id, `the sample of ${id}`);
});

test('100 is as made, 0 is off, more is louder; settings from before keep their values and get the rest', () => {
  for (const n of ALL) { assert.equal(levelOf(MIX, n), 1); assert.equal(levelOf({}, n), 1); const k = keyOf(sourceOf(n)); assert.equal(levelOf({ [k]: 0 }, n), 0); assert.ok(levelOf({ [k]: 150 }, n) > 2 && levelOf({ [k]: 50 }, n) < 0.3); assert.equal(levelOf({ [k]: 'x' }, n), 1); }
  globalThis.localStorage = { getItem: () => JSON.stringify({ volume: 35, volWorld: 0, sound: false, 'mix-birds': 40 }) }; const s = loadSettings(); delete globalThis.localStorage;
  assert.deepEqual([s.volume, s.volWorld, s.sound, s['mix-birds'], s['mix-rivers'], s.volTrains], [35, 0, false, 40, 100, 100]); assert.ok(Object.keys(MIX).every(k => k in DEFAULTS));
});

test('at 0 a sound is never played: the land, single calls, trains and samples', () => {
  const tr = { loco: 'mixed' }, m = { idle: 1, roll: 1, brake: 1, work: 1, v: 9, beat: 6, chuffs: 3, rate: 4, events: ['whistle', 'pip', 'hiss'] };
  for (const off of [null, ...Object.keys(SOURCES)]) {
    const { ctx, audio, amb } = players({ ...MIX, ...(off && { [keyOf(off)]: 0 }) }), heard = new Set();
    for (const n of NAMES.filter(x => !x.startsWith('piano'))) { amb.loops.clear(); amb.live.calls = 0; const one = { name: n, rate: 600, gain: 0.5, pan: 0 }, was = ctx.began.length; amb.play({ loops: isLoop(n) ? { [n]: one } : {}, now: [], calls: isLoop(n) ? [] : [one] }, 9, 0.25); assert.equal(ctx.began.length - was, sourceOf(n) === off ? 0 : 1, n); }
    const v = audio.voice(); audio.apply(v, tr, m, { gain: 1, pan: 0 }); audio.shots = 0; audio.apply(v, { loco: 'tank' }, { ...m, beat: 3 }, { gain: 1, pan: 0 });
    for (const id of Object.keys(SOURCES)) { const t = new Tryout(audio, amb); t.play(id); if (id === off) assert.deepEqual(t.last.names, [], id); else assert.equal(t.last.names.length, SOURCES[id].try.length); }
    for (const s of ctx.began) heard.add(sourceOf(s.buffer.name)); assert.ok(!off || !heard.has(off), `${off} is off`); assert.equal(heard.size, Object.keys(SOURCES).length - (off ? 1 : 0), `all others are heard without ${off}`);
  }
});

test('a slider moves what is playing, and at 0 stops it', () => {
  const s = { ...MIX }, { ctx, audio, amb } = players(s), v = audio.voice(), m = { idle: 0.5, roll: 1, brake: 0, work: 1, v: 9, beat: 0, chuffs: 0, rate: 4, events: [] }, go = () => audio.apply(v, { loco: 'mixed' }, m, { gain: 1, pan: 0 });
  go(); const { roll } = v.loops, full = roll.g.gain.value; s['mix-wheels'] = 50; go(); assert.ok(Math.abs(roll.g.gain.value - full / 4) < 1e-9); s['mix-wheels'] = 0; go(); assert.ok(roll.src.over && !v.loops.roll && v.loops.idle); s['mix-wheels'] = 100; go(); assert.ok(v.loops.roll && v.loops.roll !== roll); audio.drop(v);
  const world = new World('wild', { size: 256 }), c = world.map.sites.villages[0], look = () => { amb.at = -1; amb.update(world, () => ({ cam: { x: (c.cx - c.cy) * 16, y: (c.cx + c.cy) * 8, vis: 1, W: 800, H: 600 }, weather: { rain: 1, wind: 0.5 } })); };
  look(); const rain = amb.loops.get('rain'); assert.ok(rain && amb.loops.has('wind')); s['mix-rain'] = 0; look(); assert.ok(rain.off && rain.src.over); const began = ctx.began.length; look(); assert.ok(!ctx.began.slice(began).some(b => b.buffer.name === 'rain'));
});

test('people talking: silent at 1/2 and further out, faint at 1x, all of it at 2x and 4x; bells and dogs go on', () => {
  const at = (vis, isMap = false) => talkAt({ vis, isMap }); assert.deepEqual([at(0.05, true), at(0.25), at(0.5), at(2), at(4)], [0, 0, 0, 1, 1]); assert.ok(at(1) > 0.1 && at(1) < 0.4); let was = -1; for (let v = 0.4; v < 4; v *= 1.05) { assert.ok(at(v) >= was && at(v) - was < 0.08 || was < 0, `${v}`); was = at(v); }
  const world = new World('wild', { size: 256 }), { map } = world; while (busy(world.seed, world.tick) < 0.9) world.tick += 50; const v = [...map.sites.villages].sort((a, b) => (b.built || 0) - (a.built || 0))[0], see = vis => scapeOf(world, { cam: { x: (v.cx - v.cy) * 16, y: (v.cx + v.cy) * 8 - map.corner(Math.floor(v.cx), Math.floor(v.cy)) * 8, vis, W: 800, H: 600 } });
  assert.ok(!see(0.5).loops.crowd && !see(0.25).loops.crowd); assert.ok(see(1).loops.crowd.gain * 2 < see(2).loops.crowd.gain); assert.ok(Math.abs(see(4).loops.crowd.gain - see(2).loops.crowd.gain) < 0.02); assert.ok(see(0.5).calls.some(c => c.name === 'dog'));
  world.stations.list.set(1, { id: 1, x: v.cx, y: v.cy, len: 4, axis: 0, cls: 'halt' }); world.passengers.standingAt = () => 60; const crowd = see(1).loops.crowd.gain; assert.ok(crowd > 0 && !see(0.5).loops.crowd && see(2).loops.crowd.gain > 2 * crowd, 'platforms too');
});

test('steam engines on the fields are heard while they are under way, not in a paused game', () => {
  const world = new World('wild', { size: 256 }), at = { X: 100 * 16, Y: 100 * 16, Z: world.map.corner(100, 100) * 8 }, look = o => scapeOf(world, { cam: { x: 0, y: 1600 - at.Z, vis: 1, W: 800, H: 600 }, ...o }).loops.traction;
  assert.ok(look({ engines: [at] }).gain > 0.2); assert.ok(!look({}) && !look({ engines: [at], paused: true }));
});

/** Loudness in dB of each octave round the given middles: the power of sines measured at many places in each. */
function octaves(a, mids) {
  const N = 4096, win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  return mids.map(f => { let p = 0; const K = 24; for (let k = 0; k < K; k++) { const w = 2 * Math.PI * f * 2 ** ((k + 0.5) / K - 0.5) / RATE; for (let at = 0; at + N <= a.length; at += N * 3) { let re = 0, im = 0; for (let i = 0; i < N; i++) { const s = a[at + i] * win[i]; re += s * Math.cos(w * i); im += s * Math.sin(w * i); } p += re * re + im * im; } } return 10 * Math.log10(p); });
}
test('a river is pink noise: 3 dB less for every octave, slowly rising and falling, on the side where the river is, and quiet', () => {
  const a = make('stream'), db = octaves(a, [125, 250, 500, 1000, 2000, 4000]); for (let i = 1; i < db.length; i++) assert.ok(Math.abs(db[i] - db[i - 1] + 3) < 1.2, `octave ${i}: ${db.map(v => v.toFixed(1))}`); assert.ok(Math.abs((db[5] - db[0]) / 5 + 3) < 0.4, `${(db[5] - db[0]) / 5} dB an octave`);
  const sec = Array.from({ length: 14 }, (_, k) => { let s = 0; for (let i = k * RATE; i < (k + 1) * RATE; i++) s += a[i] ** 2; return Math.sqrt(s / RATE); }); assert.ok(Math.max(...sec) > 1.15 * Math.min(...sec) && Math.max(...sec) < 3 * Math.min(...sec), 'it swells a little');
  const world = new World('wild', { size: 256 }), { map } = world, side = {}; let most = 0; for (let y = 20; y < 236; y += 3) for (let x = 20; x < 236; x += 3) { const l = scapeOf(world, { cam: { x: (x - y) * 16, y: (x + y) * 8 - map.corner(x, y) * 8, vis: 1, W: 800, H: 600 } }).loops.stream; if (!l) continue; most = Math.max(most, l.gain); if (l.pan < -0.3) side.left = true; if (l.pan > 0.3) side.right = true; }
  assert.ok(most > 0.05 && most <= 0.18, `${most}`); assert.ok(side.left && side.right);
});
