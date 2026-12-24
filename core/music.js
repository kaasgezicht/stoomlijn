// The music player (PLAN §104): plays core/playlist.js through one <audio> element, so a piece streams and never sits in memory whole. It goes over
// the music volume of core/audio.js. A piece that can't be had (no network) is passed over. Pieces kept for offline and the player's own files are in
// a cache of their own, which the service worker leaves alone.
import DATA from '../data/music.json' with { type: 'json' };
import { Playlist } from './playlist.js';

export const PIECES = DATA.pieces, addressOf = p => `sounds/music/${p.id}.mp3?v=${p.hash}`, STORE = 'stoomlijnmusic';
const KEY = 'stoomlijn.music', FADE = 0.7, REST = 2, SOFT = 0.4, STUCK = 20, AGAIN = 30;      // seconds: a fade, silence between pieces, waiting for data, until pieces that failed are tried again; SOFT: loudness while the game is paused
const ownAt = id => `sounds/music/own/${encodeURIComponent(id)}`;

export class Music {
  /** audio: TrainAudio; the rest is for the tests: make() gives an audio element, store a cache, keep what remembers the list. */
  constructor(audio, settings, { make = () => new Audio(), caches = globalThis.caches, memory = globalThis.localStorage } = {}) {
    this.audio = audio; this.s = settings; this.make = make; this.caches = caches; this.memory = memory; let kept = null; try { kept = JSON.parse(memory.getItem(KEY)); } catch { /* none, or damaged */ }
    this.list = new Playlist(PIECES, kept); this.el = null; this.gain = null; this.level = -1; this.missing = new Set(); this.turn = 0; this.after = null; this.loading = false; this.kept = new Set(); this.keeping = false; this.rev = 0; this.quiet = false; this.failedAt = 0; this.moved = [0, 0];
  }
  remember() { this.rev++; try { this.memory.setItem(KEY, JSON.stringify(this.list.state())); } catch { /* private mode */ } }

  /** From the first tap or key: browsers let an element play only from there on. */
  unlock() {
    const { ctx, buses } = this.audio; if (this.el || !ctx) return; const el = this.el = this.make(); el.preload = 'auto'; this.gain = ctx.createGain(); this.gain.gain.value = 0; ctx.createMediaElementSource(el).connect(this.gain).connect(buses.music);
    el.addEventListener('ended', () => { if (!this.loading && !this.after) this.later(this.list.next(true, this.missing), REST); }); el.addEventListener('error', () => { if (el.getAttribute('src')) this.failed(); });
    for (const e of ['play', 'pause', 'loadedmetadata']) el.addEventListener(e, () => { this.rev++; this.tell(); }); globalThis.document?.addEventListener('visibilitychange', () => { if (document.hidden) el.pause(); }); this.keys(); this.look().then(() => this.list.keep && this.keepAll());
    if (this.wanted) this.go(this.list.now && !this.list.off.has(this.list.now) ? this.list.now : this.list.next());
  }
  /** May anything be heard at all? */
  get audible() { return this.s.sound !== false && (this.s.volume ?? 70) > 0 && (this.s.volMusic ?? 50) > 0 && !globalThis.document?.hidden; }
  get wanted() { return this.list.on && this.audible; }
  get now() { return this.audio.ctx?.currentTime ?? 0; }

  /** Once a frame. quiet: the game is paused, so softer. */
  update(quiet = false) {
    const { el } = this; if (!el || this.audio.ctx.state === 'closed') return; const t = this.now, want = this.wanted && !this.after?.fade; this.quiet = quiet;
    const level = want ? (quiet ? SOFT : 1) : 0; if (level !== this.level) { this.level = level; this.gain.gain.setTargetAtTime(level, t, FADE / 3); this.since = t; }
    if (this.after && t >= this.after.at && this.wanted) { const { id, back } = this.after; this.after = null; this.go(id, back); return; }
    if (!this.wanted) { if (!el.paused && (t - this.since > FADE || this.audio.ctx.state !== 'running')) el.pause(); return; }
    if (this.after || this.loading) return;
    if (!this.playing) { if (!this.failedAt || t - this.failedAt > AGAIN) { this.missing.clear(); const id = this.list.next(false); if (id) this.go(id); } return; }
    if (el.paused && !el.ended) { if (t - (this.tried ?? -9) > 1) { this.tried = t; this.start(); } return; }
    if (el.currentTime !== this.moved[0]) this.moved = [el.currentTime, t]; else if (t - this.moved[1] > STUCK && !el.ended) this.failed();
  }

  /** Something else after a while; fade: what plays now goes down first. */
  later(id, wait, { fade = false, back = false } = {}) { if (!id) { this.stop(); return; } this.after = { id, at: this.now + wait, fade, back }; }
  stop() { this.after = null; this.playing = null; this.turn++; this.loading = false; if (this.el) { this.el.pause(); this.el.removeAttribute('src'); } this.rev++; this.tell(); }

  /** Play this piece now. */
  async go(id, back = false) {
    if (!id) return; const turn = ++this.turn, p = this.list.all.get(id); if (!p) return; this.loading = true; this.after = null; this.list.start(id, back); this.playing = id; this.remember();
    let url = p.own ? null : addressOf(p); if (p.own || this.kept.has(id)) { const got = await this.fromStore(p.own ? ownAt(id) : url); if (turn !== this.turn) return; if (got) url = got; }
    if (this.blob) { URL.revokeObjectURL(this.blob); this.blob = null; } if (!url) { this.failed(); return; } if (url.startsWith('blob:')) this.blob = url;
    this.el.src = url; this.loading = false; this.moved = [0, this.now]; this.level = -1; this.start(); this.tell();
  }
  start() { this.tried = this.now; const p = this.el.play(); p?.catch?.(() => {}); }      // refused before a tap: tried again; a file that is not there gives 'error'
  failed() { const id = this.playing; this.loading = false; if (id) this.missing.add(id); const n = this.list.next(false, this.missing); if (n) this.later(n, 0.5); else { this.stop(); this.failedAt = this.now || 1; } this.rev++; }

  // ---- what the player presses ----
  toggle(on = !this.list.on) { this.list.on = on; this.remember(); if (!on || !this.el || !this.audible) return; this.failedAt = 0; if (!this.playing) { this.missing.clear(); this.go(this.list.now && !this.list.off.has(this.list.now) ? this.list.now : this.list.next()); } else if (!this.loading && !this.after) this.start(); }
  skip(by) { this.missing.clear(); if (by < 0 && this.playing && this.time > 4) { this.seek(0); return; } const id = by < 0 ? this.list.back() : this.list.next(); this.pick(id, by < 0); }
  /** A piece from the list, also one without a tick. */
  pick(id, back = false) { if (!id || !this.el) return; this.failedAt = 0; this.missing.delete(id); const sounds = this.playing && !this.el.paused && this.wanted; this.list.on = true; if (sounds) { this.later(id, FADE, { fade: true, back }); this.rev++; } else this.go(id, back); }
  tick(id, on) {
    this.list.tick(id, on); this.failedAt = 0; this.missing.clear(); if (!on && this.playing === id) { const n = this.list.next(); if (n && this.wanted) this.later(n, FADE, { fade: true }); else if (n) { this.stop(); } else this.stop(); } else if (!on && this.after?.id === id) this.after.id = this.list.next() ?? null;
    if (this.after && !this.after.id) this.stop(); this.remember(); if (on && this.list.keep) this.keepAll();
  }
  set(what, v) { this.list[what] = v; this.list.heard.clear(); this.remember(); }
  move(id, by) { if (this.list.move(id, by)) this.remember(); }
  get time() { return this.el && this.playing && !this.loading ? this.el.currentTime || 0 : 0; }
  get length() { const d = this.loading ? 0 : this.el?.duration; return Number.isFinite(d) && d > 0 ? d : this.list.piece?.seconds || 0; }
  seek(t) { if (this.el && this.playing) { this.el.currentTime = Math.max(0, Math.min(this.length - 0.5, t)); this.tell(); } }

  // ---- kept on the device ----
  async store() { return this.caches ? this.caches.open(STORE) : null; }
  async fromStore(url) { try { const r = await (await this.store())?.match(url); return r ? URL.createObjectURL(await r.blob()) : null; } catch { return null; } }
  /** Which pieces are there; what belongs to no piece any more goes. */
  async look() {
    try { const c = await this.store(); if (!c) return; const at = new Map(PIECES.map(p => [addressOf(p), p.id])), own = new Set(this.list.own.map(p => ownAt(p.id))); this.kept.clear();
      for (const r of await c.keys()) { const k = r.url.slice(r.url.indexOf('sounds/music/')), id = at.get(k); if (id) this.kept.add(id); else if (!own.has(k)) await c.delete(r); } } catch { /* no store here */ } this.rev++;
  }
  /** Fetch every ticked piece that is not here yet, one after the other. */
  async keepAll() {
    if (this.keeping) return; this.keeping = true; this.rev++; let bad = 0;
    try { const c = await this.store(); for (let p; c && this.list.keep && bad < 3 && (p = PIECES.find(x => !this.kept.has(x.id) && !this.list.off.has(x.id)));) { const r = await fetch(addressOf(p)).catch(() => null); if (!r?.ok || r.status !== 200) { bad++; await new Promise(ok => setTimeout(ok, 1500)); continue; } await c.put(addressOf(p), r); this.kept.add(p.id); this.rev++; } } catch { bad = 3; }      // full, or no store
    this.keeping = false; this.keepFailed = bad >= 3; this.rev++; if (!this.list.keep) await this.dropKept();
  }
  async keepOffline(on) { this.list.keep = on; this.keepFailed = false; this.remember(); if (on) await this.keepAll(); else if (!this.keeping) await this.dropKept(); }
  async dropKept() { try { const c = await this.store(); for (const p of PIECES) await c?.delete(addressOf(p)); } catch { /* nothing there */ } this.kept.clear(); this.rev++; }
  /** Files of the player's own; the answer is the names of those that could not be used. */
  async addFiles(files) {
    const bad = []; for (const f of files) {
      const seconds = await this.measure(f); if (!seconds) { bad.push(f.name); continue; } let n = 1; while (this.list.all.has(`own${n}`)) n++; const id = `own${n}`;
      try { await (await this.store()).put(ownAt(id), new Response(f, { headers: { 'content-type': f.type || 'audio/mpeg' } })); this.list.add({ id, title: f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').slice(0, 60), seconds }); this.remember(); } catch { bad.push(f.name); }
    }
    globalThis.navigator?.storage?.persist?.().catch(() => {}); return bad;
  }
  /** Seconds of a file, or 0 if this device can't play it. */
  measure(file) { return new Promise(ok => { const el = this.make(), url = URL.createObjectURL(file), done = s => { clearTimeout(late); URL.revokeObjectURL(url); ok(s); }, late = setTimeout(() => done(0), 8000); el.addEventListener('loadedmetadata', () => done(Number.isFinite(el.duration) ? Math.round(el.duration) || 1 : 1)); el.addEventListener('error', () => done(0)); el.preload = 'metadata'; el.src = url; }); }
  async remove(id) { const was = this.playing === id; if (!this.list.remove(id)) return; if (was) this.stop(); try { await (await this.store()).delete(ownAt(id)); } catch { /* gone already */ } this.remember(); }

  // ---- the keys of a headset, and the lock screen ----
  keys() { const m = globalThis.navigator?.mediaSession; if (!m) return; const on = (k, f) => { try { m.setActionHandler(k, f); } catch { /* not known here */ } }; on('play', () => this.toggle(true)); on('pause', () => this.toggle(false)); on('nexttrack', () => this.skip(1)); on('previoustrack', () => this.skip(-1)); on('seekto', e => this.seek(e.seekTime)); }
  tell() {
    const m = globalThis.navigator?.mediaSession, p = this.playing && this.list.all.get(this.playing); if (!m) return; m.playbackState = !p ? 'none' : this.el.paused ? 'paused' : 'playing'; if (p && this.told !== p.id && globalThis.MediaMetadata) { this.told = p.id; m.metadata = new MediaMetadata({ title: p.title, artist: p.maker, album: 'Stoomlijn', artwork: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] }); }
    try { if (p && this.length) m.setPositionState?.({ duration: this.length, position: Math.min(this.time, this.length), playbackRate: 1 }); } catch { /* between two pieces */ }
  }
  info() { return { playing: this.playing || null, on: this.list.on, time: this.time, paused: this.el?.paused ?? true, missing: [...this.missing], kept: this.kept.size, keeping: this.keeping, level: this.level }; }
}
