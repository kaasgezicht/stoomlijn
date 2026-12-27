// A short sample of a source of sound (PLAN §103), as loud as its sliders make it: a tap on its name in the settings. One at a time.
import { SOURCES, WITH_TRAINS, levelOf } from './mixer.js';

const WAIT = 0.15, GIVE_UP = 20;      // seconds between two looks whether the sounds are there, and until it is let go

export class Tryout {
  constructor(audio, ambience) { this.audio = audio; this.ambience = ambience; this.live = []; this.turn = 0; this.last = null; }

  /** Play it, now or as soon as its sounds are made or loaded. */
  play(source, turn = ++this.turn, waited = 0) {
    this.audio.unlock(); const { ctx } = this.audio, parts = SOURCES[source]?.try; if (!ctx || !parts || turn !== this.turn) return; if (!waited) this.stop();
    const buf = n => this.audio.buf[n] || this.ambience.buf[n]; this.ambience.load(true);
    if (ctx.state !== 'running' || parts.some(([n]) => !buf(n))) { if (waited < GIVE_UP) setTimeout(() => this.play(source, turn, waited + WAIT), WAIT * 1000); return; }
    const t = ctx.currentTime + 0.02; this.last = { source, names: [] };
    for (const [name, gain, after = 0, len = 0] of parts) {
      const v = gain * levelOf(this.audio.s, name); if (!v) continue; const src = ctx.createBufferSource(), g = ctx.createGain(), at = t + after, trains = !!this.audio.buf[name] || WITH_TRAINS.has(name);
      src.buffer = buf(name); src.loop = !!len; src.connect(g).connect(this.audio.buses[trains ? 'trains' : 'world']); g.gain.setValueAtTime(len ? 0 : v, at);
      if (len) { g.gain.setTargetAtTime(v, at, 0.08); g.gain.setTargetAtTime(0, at + len - 0.5, 0.12); }
      src.start(at); if (len) src.stop(at + len); this.live.push({ src, g }); src.onended = () => { this.live = this.live.filter(l => l.src !== src); g.disconnect(); }; this.last.names.push(name);
    }
  }
  stop() { if (!this.live.length) return; const t = this.audio.ctx.currentTime; for (const { src, g } of this.live) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.03); src.stop(t + 0.15); } }
}
