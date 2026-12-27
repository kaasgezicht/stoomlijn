// Plays the land around the player (PLAN §96) on the train sounds' audio context, each on its own volume. What is heard comes from
// core/soundscape.js, the sounds themselves from core/synth.js in a worker. Never more at once than MOST says.
import { scapeOf } from './soundscape.js';
import { levelOf, WITH_TRAINS } from './mixer.js';
import { stampedInit } from '../workers/load.js';

export const MOST = { loops: 6, calls: 8 };      // sounds at once: loops, single sounds
const EVERY = 0.25, LATER = 4;           // seconds between two looks at the world; how long after the first tap the sounds are made

export class Ambience {
  /** audio: TrainAudio (its context and buses). */
  constructor(audio, settings) { this.audio = audio; this.s = settings; this.buf = {}; this.loops = new Map(); this.live = { calls: 0 }; this.scape = null; this.at = -1; this.world = null; this.played = []; this.worker = null; this.random = Math.random; }

  /** Have the sounds made, once there is a context. */
  load(now = false) {
    if (this.worker || (!now && this.audio.ctx.currentTime < LATER) || typeof Worker === 'undefined') return; const init = stampedInit('./core/synth.js');
    this.worker = new Worker(new URL(init.map['./workers/sound.worker.js'] || './workers/sound.worker.js', init.base), { type: 'module' });
    this.worker.onmessage = ({ data: d }) => { if (d.done) { this.worker.terminate(); this.made = d.ms; return; } this.take(d.name, d.samples, d.rate, d.loop); }; this.worker.postMessage({ init });
  }
  take(name, samples, rate, loop) { const b = this.audio.ctx.createBuffer(1, samples.length, rate); b.getChannelData(0).set(samples); b.loops = loop; this.buf[name] = b; }

  /** Once a frame. view: what scapeOf wants (made only when needed: a function), or null outside a game. */
  update(world, view) {
    const ctx = this.audio.ctx; if (!ctx || ctx.state !== 'running') return; this.load(); const t = ctx.currentTime, on = this.s.sound !== false && (this.s.volume ?? 70) > 0;
    if (world !== this.world) { this.world = world; this.scape = null; this.at = -1; if (!world) this.hush(); }
    if (!world || !on || !((this.s.volWorld ?? 80) || (this.s.volTrains ?? 100))) { this.hush(); return; } if (t - this.at < EVERY && t >= this.at) return;
    const dt = this.at < 0 ? EVERY : Math.min(1, t - this.at); this.at = t; this.play(this.scape = scapeOf(world, view(), this.scape), t, dt);
  }
  /** Play what is heard now, each sound as loud as its slider makes it; what is at 0 takes no place. */
  play(s, t, dt) {
    const keep = new Set();
    for (const [name, l] of Object.entries(s.loops).map(([n, l]) => [n, { gain: l.gain * this.mine(n), pan: l.pan }]).filter(([n, l]) => this.buf[n] && l.gain).sort((a, b) => b[1].gain - a[1].gain).slice(0, MOST.loops)) { keep.add(name); this.hum(name, l, t); }
    for (const [name, v] of this.loops) if (!keep.has(name)) this.stop(name, v, t);
    for (const c of s.now) this.call(c, t + (c.after || 0)); for (const c of s.calls) if (this.random() < c.rate / 60 * dt) this.call(c, t + this.random() * EVERY);
  }

  hum(name, { gain, pan }, t) {
    let v = this.loops.get(name);
    if (!v) { if (this.loops.size >= MOST.loops) return; const ctx = this.audio.ctx, src = ctx.createBufferSource(), out = this.line(this.bus(name), 0); src.buffer = this.buf[name]; src.loop = true; src.connect(out.g); src.start(t, this.random() * src.buffer.duration); this.loops.set(name, v = { src, ...out }); }
    if (v.off) { if (t < v.off) return; } v.g.gain.setTargetAtTime(gain, t, 0.5); v.p?.pan.setTargetAtTime(pan, t, 0.4);
  }
  /** Fade a loop out; its place is free when it is silent. */
  stop(name, v, t) { if (v.off) return; v.off = t + 1.6; v.g.gain.setTargetAtTime(0, t, 0.35); v.src.onended = () => { if (this.loops.get(name) === v) this.loops.delete(name); v.g.disconnect(); }; v.src.stop(v.off); }
  hush() { const t = this.audio.ctx.currentTime; for (const [n, v] of this.loops) this.stop(n, v, t); }

  /** How loud its slider makes a sound; nothing where the volume it comes under is at 0. */
  mine(name) { return (WITH_TRAINS.has(name) ? this.s.volTrains ?? 100 : this.s.volWorld ?? 80) ? levelOf(this.s, name) : 0; }
  /** Under which volume a sound comes: that of the surroundings, or of the trains. */
  bus(name) { return this.audio.buses[WITH_TRAINS.has(name) ? 'trains' : 'world']; }
  line(bus, gain) { const ctx = this.audio.ctx, g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; g.gain.value = gain; if (p) g.connect(p).connect(bus); else g.connect(bus); return { g, p }; }
  /** One single sound, a little higher or lower each time. */
  call({ name, gain, pan }, when) {
    const mine = this.mine(name); if (!mine || !this.buf[name] || this.live.calls >= MOST.calls) return false; const src = this.audio.ctx.createBufferSource(), { g, p } = this.line(this.bus(name), gain * mine * (0.7 + 0.3 * this.random()));
    src.buffer = this.buf[name]; src.playbackRate.value = name === 'bell' ? 1 : 0.93 + this.random() * 0.14; if (p) p.pan.value = pan ?? (this.random() * 1.4 - 0.7); src.connect(g); this.live.calls++; src.onended = () => { this.live.calls--; g.disconnect(); }; src.start(when);
    this.played.push(name); if (this.played.length > 60) this.played.shift(); return true;
  }

  info() { return { made: Object.keys(this.buf).length, ms: this.made, loops: [...this.loops].filter(([, v]) => !v.off).map(([n]) => n), ...this.live, played: [...this.played] }; }
}
