// The player's list of music (PLAN §104): which pieces, in what order, which are ticked, what comes next. Pure; core/music.js plays it.
// What it keeps is a plain object: { order, off, own, shuffle, one, on, keep, now }.
export class Playlist {
  /** pieces: those of the game (data/music.json); kept: what `state()` gave last time, or nothing. */
  constructor(pieces, kept = null, random = Math.random) {
    const k = kept && typeof kept === 'object' ? kept : {}, ids = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);
    this.random = random; this.own = (Array.isArray(k.own) ? k.own : []).filter(o => o && typeof o.id === 'string' && typeof o.title === 'string').map(o => ({ id: o.id, title: o.title, maker: '', seconds: Number(o.seconds) || 0, own: true }));
    this.all = new Map([...pieces, ...this.own].map(p => [p.id, p]));
    this.order = [...new Set([...ids(k.order).filter(id => this.all.has(id)), ...this.all.keys()])];       // a piece that is new comes last
    this.off = new Set(ids(k.off).filter(id => this.all.has(id))); this.shuffle = !!k.shuffle; this.one = !!k.one; this.on = k.on !== false; this.keep = !!k.keep; this.now = this.all.has(k.now) ? k.now : null;
    this.heard = new Set(); this.past = [];
  }
  state() { return { order: this.order, off: [...this.off], own: this.own.map(({ id, title, seconds }) => ({ id, title, seconds })), shuffle: this.shuffle, one: this.one, on: this.on, keep: this.keep, now: this.now }; }
  get list() { return this.order.map(id => ({ ...this.all.get(id), ticked: !this.off.has(id) })); }
  get piece() { return this.all.get(this.now) || null; }

  /** The piece after this one, or null when nothing can be played. ended: it ran out by itself, so "this piece again" counts; skip: ids that can't be played now. */
  next(ended = false, skip = new Set()) {
    const can = id => !this.off.has(id) && !skip.has(id), open = this.order.filter(can); if (!open.length) return null; if (ended && this.one && this.now && can(this.now)) return this.now;
    if (this.shuffle) {                                      // every piece once before one comes back
      let left = open.filter(id => !this.heard.has(id) && id !== this.now); if (!left.length) { this.heard.clear(); left = open.filter(id => id !== this.now); } return left.length ? left[Math.floor(this.random() * left.length)] : open[0];
    }
    const at = this.order.indexOf(this.now), n = this.order.length; for (let k = 1; k <= n; k++) { const id = this.order[(at + k + n) % n]; if (can(id)) return id; } return null;
  }
  /** The one heard before this, or the one above it in the list. */
  back(skip = new Set()) {
    const can = id => this.all.has(id) && !this.off.has(id) && !skip.has(id); while (this.past.length) { const id = this.past.pop(); if (can(id) && id !== this.now) return id; }
    const n = this.order.length, at = Math.max(0, this.order.indexOf(this.now)); for (let k = 1; k <= n; k++) { const id = this.order[(at - k + n) % n]; if (can(id)) return id; } return null;
  }
  /** This one plays now. back: it was reached by going back. */
  start(id, back = false) { if (this.now && this.now !== id && !back) { this.past.push(this.now); if (this.past.length > 50) this.past.shift(); } this.now = id; this.heard.add(id); }

  tick(id, on) { if (on) this.off.delete(id); else this.off.add(id); }
  /** Up (-1) or down (+1) in the list. */
  move(id, by) { const a = this.order.indexOf(id), b = a + by; if (a < 0 || b < 0 || b >= this.order.length) return false; [this.order[a], this.order[b]] = [this.order[b], this.order[a]]; return true; }
  add(piece) { const p = { maker: '', seconds: 0, ...piece, own: true }; this.own.push(p); this.all.set(p.id, p); this.order.push(p.id); }
  /** Take a file of the player's own out; the game's pieces stay, they can only be unticked. */
  remove(id) { if (!this.all.get(id)?.own) return false; this.own = this.own.filter(p => p.id !== id); this.all.delete(id); this.order = this.order.filter(x => x !== id); this.off.delete(id); this.heard.delete(id); if (this.now === id) this.now = null; return true; }
}
