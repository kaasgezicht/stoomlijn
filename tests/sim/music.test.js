// The music player (PLAN §104): the list, its order and ticks; what plays with no network, a missing piece, nothing ticked; licences for every file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { stamp } from '../../tools/stamp.js';
const { Playlist } = await import('../../core/playlist.js');
const { Music, PIECES, addressOf } = await import('../../core/music.js');

const P = ['a', 'b', 'c', 'd'].map(id => ({ id, title: id.toUpperCase(), maker: 'm', seconds: 100 }));
const walk = (l, n, ended = true) => { let s = ''; for (let i = 0; i < n; i++) { const id = l.next(ended); if (!id) return `${s}-`; l.start(id); s += id; } return s; };

test('every file has a maker, a source and a licence that lets the game pass it on; bytes, length and list agree; none is in the first download', () => {
  const files = readdirSync('sounds/music').filter(f => f !== 'README.md'), readme = readFileSync('sounds/music/README.md', 'utf8'); assert.deepEqual(files.map(f => f.replace('.mp3', '')).sort(), PIECES.map(p => p.id).sort()); assert.ok(PIECES.length >= 10 && PIECES.length <= 14);
  let all = 0; for (const p of PIECES) {
    const b = readFileSync(`sounds/music/${p.id}.mp3`); assert.equal(b.length, p.bytes, p.id); assert.equal(createHash('sha1').update(b).digest('hex').slice(0, 8), p.hash, p.id); all += b.length; assert.ok(Math.abs(b.length * 8 / 112000 - p.seconds) < 3, `${p.id} is as long as it says`);
    assert.ok(p.title && p.maker && ['CC0 1.0', 'CC BY 4.0'].includes(p.licence) && /^https:\/\/(opengameart\.org\/content\/|incompetech\.com\/)/.test(p.source), p.id); const row = readme.split('\n').find(l => l.startsWith(`| ${p.id}.mp3 |`)); for (const w of [p.title, p.maker, p.source, p.licence]) assert.ok(row?.includes(w), `${p.id}: ${w} in the README`);
  }
  assert.ok(all < 40e6, `${all} bytes`); assert.ok(!Object.keys(stamp().files).some(u => u.startsWith('sounds/music')), 'not in the first download');
});

test('the list: in order and round again, ticks, this piece again, moving, a piece that is new or gone, all remembered', () => {
  const l = new Playlist(P); assert.equal(walk(l, 6), 'abcdab'); l.tick('c', false); assert.equal(walk(l, 4), 'dabd'); l.one = true; assert.equal(walk(l, 3), 'ddd'); assert.equal(l.next(false), 'a', 'Next goes on all the same'); l.one = false;
  assert.ok(l.move('d', -1) && l.move('d', -1) && !l.move('a', -1) && !l.move('c', 1)); assert.equal(l.order.join(''), 'adbc'); assert.equal(walk(l, 3), 'bad');
  l.shuffle = true; const again = new Playlist([...P.slice(1), { id: 'e', title: 'E', maker: 'm', seconds: 9 }], JSON.parse(JSON.stringify(l.state()))); assert.equal(again.order.join(''), 'dbce'); assert.ok(again.off.has('c') && again.shuffle && again.now === 'd');
  for (const k of ['a', 'b', 'c', 'd']) l.tick(k, false); assert.equal(l.next(), null, 'all off: silence'); assert.equal(l.back(), null); assert.equal(new Playlist(P, { order: 5, off: 'x', own: [{}], now: 7 }).order.join(''), 'abcd', 'a damaged memory');
});

test('mixed order: each piece once before one comes back, never twice in a row; back goes the way one came', () => {
  let s = 7; const l = new Playlist(P, { shuffle: true }, () => (s = s * 16807 % 2147483647) / 2147483647), all = walk(l, 400); for (let i = 1; i < all.length; i++) assert.notEqual(all[i], all[i - 1]); for (const k of 'abcd') assert.ok(all.split(k).length > 80, k);
  assert.equal(new Set(walk(new Playlist(P, { shuffle: true }), 4)).size, 4); const m = new Playlist(P); walk(m, 3); const one = m.back(); m.start(one, true); const two = m.back(); m.start(two, true); assert.equal(one + two, 'ba'); assert.equal(m.back(), 'd', 'then up the list');
});

/** An <audio> element and a context by the clock; gone: addresses that can't be had. */
function player(settings = {}, { gone = () => false, kept = null } = {}) {
  const clock = { t: 0 }, param = { value: 0, setTargetAtTime(v) { this.value = v; } }, asked = [], ears = {}, el = { paused: true, ended: false, currentTime: 0, duration: NaN, url: '', addEventListener(e, f) { (ears[e] ||= []).push(f); }, getAttribute() { return this.url; }, removeAttribute() { this.url = ''; }, pause() { this.paused = true; },
    set src(u) { this.url = u; this.currentTime = 0; this.ended = false; this.paused = true; asked.push(u); this.bad = gone(u); }, play() { this.paused = false; this.ended = false; return Promise.resolve(); } };
  const box = new Map(kept && [['stoomlijn.music', JSON.stringify(kept)]]), memory = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) }, node = { connect: n => n }, ctx = { state: 'running', get currentTime() { return clock.t; }, createGain: () => ({ ...node, gain: param }), createMediaElementSource: () => node };
  const m = new Music({ ctx, buses: { music: node } }, settings, { make: () => el, caches: null, memory }), say = e => (ears[e] || []).forEach(f => f());
  const go = (s, quiet = false) => { for (let i = 0; i < s * 20; i++) { clock.t += 0.05; if (!el.paused && el.url) { if (el.bad) { el.paused = true; el.bad = false; say('error'); } else { el.duration = 90; el.currentTime += 0.05; if (el.currentTime >= 90) { el.paused = true; el.ended = true; say('ended'); } } } m.update(quiet); } };
  const titles = () => asked.map(u => u.match(/music\/([^.]+)/)[1]); return { m, el, go, param, asked, titles, memory };
}
const ids = PIECES.map(p => p.id);

test('it starts with the first tap, goes from piece to piece, softer while the game is paused, and remembers where it was', () => {
  const { m, el, go, param, asked, titles, memory } = player(); go(5); assert.equal(asked.length, 0, 'nothing before a tap'); m.unlock(); assert.equal(asked[0], addressOf(PIECES[0])); go(1); assert.ok(!el.paused && param.value === 1); go(1, true); assert.ok(param.value > 0 && param.value < 0.6 && !el.paused); go(100); assert.deepEqual(titles(), ids.slice(0, 2));
  m.skip(1); go(0.3); assert.equal(param.value, 0, 'the old one fades first'); assert.equal(asked.length, 2); go(2); assert.equal(titles()[2], ids[2]); assert.equal(param.value, 1); m.skip(-1); go(2); assert.equal(titles()[3], ids[1], 'back'); go(5); m.skip(-1); go(1); assert.ok(m.playing === ids[1] && m.time < 2 && asked.length === 4, 'late in a piece: its beginning'); m.seek(50); assert.equal(m.time, 50);
  const later = player({}, { kept: JSON.parse(memory.getItem('stoomlijn.music')) }); later.m.unlock(); assert.equal(later.titles()[0], ids[1]);
});

test('silent when paused by the player, with the sound off, at volume 0, and with nothing ticked; and it comes back', () => {
  const s = { sound: true, volume: 70, volMusic: 50 }, { m, el, go, asked } = player(s); m.unlock(); go(3); const quiet = what => { go(3); assert.ok(el.paused, what); }, loud = what => { go(3); assert.ok(!el.paused, what); };
  m.toggle(); quiet('paused'); m.toggle(); loud('on'); for (const [k, v] of [['sound', false], ['volume', 0], ['volMusic', 0]]) { const was = s[k]; s[k] = v; quiet(k); s[k] = was; loud(`${k} back`); } assert.equal(asked.length, 1, 'the same piece goes on');
  for (const id of ids) m.tick(id, false); quiet('all off'); const n = asked.length; go(60); assert.equal(asked.length, n, 'nothing is asked for'); m.tick(ids[4], true); go(3); assert.ok(!el.paused && m.playing === ids[4]);
  m.pick(ids[0]); go(3); assert.equal(m.playing, ids[0], 'one without a tick, by hand'); go(95); assert.equal(m.playing, ids[4], 'then the list again');
});

test('a piece that is missing is passed over; without a network it waits, asks again now and then, and goes on when it is back', () => {
  const a = player({}, { gone: u => u.includes(ids[1]) || u.includes(ids[2]) }); a.m.unlock(); a.go(100); assert.equal(a.m.playing, ids[3]); assert.ok(a.m.missing.has(ids[1]) && !a.el.paused);
  let away = true; const b = player({}, { gone: () => away }); b.m.unlock(); b.go(20); assert.ok(!b.m.playing && b.m.failedAt); const n = b.asked.length; assert.equal(n, ids.length, 'each once'); b.go(5); assert.equal(b.asked.length, n); away = false; b.go(40); assert.ok(b.m.playing && !b.el.paused);
  const c = player(); c.m.unlock(); c.go(1); c.el.play = function () { this.paused = false; }; const stuck = c.el; Object.defineProperty(stuck, 'currentTime', { get: () => 1, set() {} }); c.go(25); assert.ok(c.m.missing.has(ids[0]) || c.asked.length > 1, 'no data for a long time: the next');
});
