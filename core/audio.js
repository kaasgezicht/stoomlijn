// Train sounds from real recordings (sounds/*.mp3: CC0 recordings from freesound.org, see
// sounds/README.md), played with Web Audio. Every train within earshot gets a voice: the idle
// simmer, rolling wheels and squealing brakes as loops, a chuff on every beat of its wheels (four
// a turn, so they keep time with the rods), the whistle as it leaves a station, two short toots when
// it turns round, a hiss of steam as it starts. How loud and from which side: core/soundmix.js.
// Browsers only allow sound after a tap or key, so unlock() is called from the first one.
import { hearing, trainMix } from './soundmix.js';
import { levelOf } from './mixer.js';
import { carsOf } from '../render/trains.js';

const CHUFFS = ['chuff1', 'chuff2', 'chuff3', 'chuff4', 'chuff5', 'chuff6'];
const LOOPS = ['idle', 'roll', 'brake'];
export const FILES = [...CHUFFS, ...LOOPS, 'whistle', 'whistle2', 'pip', 'hiss'];
export const VOICES = 6, SHOTS = 18;                // the nearest trains only; chuffs, whistles and the like at once
const LEVEL = { idle: 0.35, roll: 0.5, brake: 0.3, chuff: 0.8, whistle: 0.7, pip: 0.6, hiss: 0.35 };
// each engine's voice: its whistle, and how its exhaust is pitched (the small tank engine barks higher)
const ENGINE = { tank: { whistle: 'whistle2', pitch: 1.12 }, terrier: { whistle: 'whistle2', pitch: 1.24, tone: 1.12 }, mixed: { whistle: 'whistle', pitch: 0.94 }, stirling: { whistle: 'whistle', pitch: 0.86, tone: 1.1 },
  goods: { whistle: 'whistle2', pitch: 1, tone: 0.86 }, heavy: { whistle: 'whistle', pitch: 0.8, tone: 0.76 }, s36: { whistle: 'whistle', pitch: 0.96, tone: 0.84 }, express: { whistle: 'whistle', pitch: 0.9, tone: 0.68 }, mallard: { whistle: 'whistle', pitch: 1.04, tone: 0.94 } };     // tone: the whistle's own pitch

/** A loop with no click where it wraps: trim the codec's padding and cross-fade the end into the start. */
function makeLoop(ctx, buf, fade = 0.5) {
  const sr = buf.sampleRate, ch = buf.getChannelData(0), trim = Math.floor(0.06 * sr), F = Math.floor(fade * sr);
  const src = ch.subarray(trim, ch.length - trim), n = src.length - F;
  const out = ctx.createBuffer(1, n, sr), o = out.getChannelData(0);
  o.set(src.subarray(0, n));
  for (let i = 0; i < F; i++) { const t = i / F; o[i] = src[i] * Math.sqrt(t) + src[n + i] * Math.sqrt(1 - t); }
  return out;
}

export class TrainAudio {
  /** settings: { sound: bool, volume: 0..100 }; base: where sounds/ is; version: cache stamp. */
  constructor(settings, version = '') {
    this.s = settings; this.version = version;
    this.ctx = null; this.buf = {}; this.loaded = 0; this.voices = new Map(); this.played = []; this.shots = 0;
    this.world = null; this.seen = new Set();
  }

  /** Make (or wake) the audio context; the first call also loads the sounds. Call from a user gesture. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();                       // many trains at once stay clean
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.buses = {}; for (const k of ['trains', 'world', 'music']) { this.buses[k] = ctx.createGain(); this.buses[k].connect(this.master); }
    this.setVolume();
    this.loading = Promise.all(FILES.map(async name => {
      try {
        const data = await (await fetch(`sounds/${name}.mp3${this.version ? `?v=${this.version}` : ''}`)).arrayBuffer();
        const b = await new Promise((ok, no) => ctx.decodeAudioData(data, ok, no));
        this.buf[name] = LOOPS.includes(name) ? makeLoop(ctx, b) : b;
        this.loaded++;
      } catch { /* a missing sound stays silent */ }
    }));
    document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend(); else ctx.resume(); });
  }

  /** Follow the settings' volume and sound on/off. */
  setVolume() {
    if (!this.ctx) return;
    const v = this.s.sound === false ? 0 : (this.s.volume ?? 70) / 100;
    this.master.gain.setTargetAtTime(v * v, this.ctx.currentTime, 0.05);
    for (const [k, of, usual] of [['trains', 'volTrains', 100], ['world', 'volWorld', 80], ['music', 'volMusic', 50]]) this.buses[k].gain.setTargetAtTime(((this.s[of] ?? usual) / 100) ** 2, this.ctx.currentTime, 0.05);
  }

  /** Once a frame: every train's mix, onto its voice (made or dropped as trains come in and out of earshot). */
  update(world, cam, alpha, paused) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.loaded < FILES.length) return;
    if (world !== this.world) {                                        // a new game or a load: no whistles for what is already there
      for (const v of this.voices.values()) this.drop(v);
      this.voices.clear(); this.world = world; this.seen = new Set(world ? world.trains.list.keys() : []);
    }
    const near = [];
    if (world) for (const tr of world.trains.list.values()) {
      const loco = carsOf(world, tr, (1 - alpha) * tr.lastMove).find(c => c.loco);
      if (loco.in === 'gone') continue;                                // inside a depot
      const h = hearing(cam, loco.X, loco.Y, loco.Z), fresh = !this.seen.has(tr.id);
      this.seen.add(tr.id);
      if (h.gain > 0.004) near.push({ tr, h, fresh });
    }
    near.sort((a, b) => b.h.gain - a.h.gain);
    const keep = new Set();
    for (const { tr, h, fresh } of near.slice(0, VOICES)) {
      keep.add(tr.id);
      let v = this.voices.get(tr.id);
      if (!v) { v = this.voice(); this.voices.set(tr.id, v); }
      const m = trainMix(tr, v.prev, world.tick, paused);
      if (fresh) m.events.push('whistle');                               // just bought
      v.prev = m;
      this.apply(v, tr, m, h);
    }
    for (const [id, v] of this.voices) if (!keep.has(id)) { this.drop(v); this.voices.delete(id); }
  }

  voice() {
    const ctx = this.ctx, out = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    out.gain.value = 0;
    if (pan) out.connect(pan).connect(this.buses.trains); else out.connect(this.buses.trains);
    return { out, pan, loops: {}, prev: null };
  }
  /** One of a voice's loops, started when it is first heard, or stopped where the player's slider is at 0. */
  loop(v, name, mine) {
    const ctx = this.ctx, had = v.loops[name];
    if (!mine) { if (had) { had.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); had.src.stop(ctx.currentTime + 0.3); delete v.loops[name]; } return null; }
    if (had) return had;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = this.buf[name]; src.loop = true; g.gain.value = 0;
    src.connect(g).connect(v.out);
    src.start(ctx.currentTime, Math.random() * src.buffer.duration);     // trains do not simmer in step
    return (v.loops[name] = { src, g });
  }

  drop(v) {
    const t = this.ctx.currentTime;
    v.out.gain.setTargetAtTime(0, t, 0.1);
    for (const l of Object.values(v.loops)) l.src.stop(t + 0.6);
  }

  apply(v, tr, m, h) {
    const t = this.ctx.currentTime, eng = ENGINE[tr.loco] || ENGINE.mixed;
    v.out.gain.setTargetAtTime(h.gain, t, 0.08);
    if (v.pan) v.pan.pan.setTargetAtTime(h.pan, t, 0.08);
    for (const name of LOOPS) { const mine = levelOf(this.s, name); this.loop(v, name, mine)?.g.gain.setTargetAtTime(m[name] * LEVEL[name] * mine, t, name === 'brake' ? 0.15 : 0.25); }
    v.loops.roll?.src.playbackRate.setTargetAtTime(0.75 + 0.5 * Math.min(1, m.v / 25), t, 0.3);
    // chuffs: at most three a frame, spread over it; short and soft when the engine only coasts
    const n = Math.min(3, Math.abs(m.chuffs)), gap = m.rate > 0 ? 1 / m.rate : 0.25;
    for (let i = 0; i < n; i++) {
      const beat = m.beat - (n - 1 - i) * Math.sign(m.chuffs), strong = ((beat % 4) + 4) % 4 === 0 ? 1.15 : ((beat % 2) + 2) % 2 ? 0.8 : 1;
      this.shot(v, CHUFFS[((beat % 6) + 6) % 6], LEVEL.chuff * (0.3 + 0.7 * m.work) * strong,
        eng.pitch * (0.96 + Math.random() * 0.08), t + i * Math.min(gap, 0.05), Math.min(0.72, gap * 1.6));
    }
    for (const e of m.events) {
      if (e === 'whistle') this.shot(v, eng.whistle, LEVEL.whistle, eng.tone || 1, t + 0.05);
      else this.shot(v, e, LEVEL[e], e === 'pip' ? eng.pitch : 1, t + 0.02);
    }
  }

  /** One sound on a train's voice. len cuts it short (chuffs at speed run into each other). */
  shot(v, name, gain, rate, when, len = 0) {
    const ctx = this.ctx, b = this.buf[name], mine = levelOf(this.s, name); gain *= mine;
    if (!mine || !b || this.shots >= SHOTS) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = b; src.playbackRate.value = rate; g.gain.value = gain;
    if (len) { g.gain.setValueAtTime(gain, when + len * 0.55); g.gain.linearRampToValueAtTime(0, when + len); }
    src.connect(g).connect(v.out); this.shots++; src.onended = () => { this.shots--; g.disconnect(); };
    src.start(when); src.stop(when + (len || b.duration / rate) + 0.05);
    this.played.push(name); if (this.played.length > 50) this.played.shift();
  }

  /** The player's whistle (train panel). */
  whistle(world, id) {
    const v = this.voices.get(id), tr = world?.trains.list.get(id);
    const e = ENGINE[tr?.loco] || ENGINE.mixed; if (v && tr) this.shot(v, e.whistle, LEVEL.whistle, e.tone || 1, this.ctx.currentTime + 0.02);
  }

  info() { return { state: this.ctx?.state ?? 'none', loaded: this.loaded, of: FILES.length, voices: this.voices.size, shots: this.shots, played: [...this.played] }; }
}
