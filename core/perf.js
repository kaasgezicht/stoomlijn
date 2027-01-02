// Measures what each picture costs while the player plays (PLAN §132.2): how long since the last one, and what the time went to. Off it does nothing at all: the
// parts of a picture are measured by putting a clock around their methods (wrap) when it starts, and taking it off again when it stops. Time is counted for the part
// that is at work now, not also for the one that called it. What workers hand in before the next picture counts for the one just made, which then lasts longer. Nothing is ever sent.
export const PARTS = ['sim', 'land', 'track', 'trees', 'buildings', 'trains', 'light', 'weather', 'map', 'screen', 'panels', 'sound', 'arrive', 'save', 'other'];
/** What is noted with each picture: ms since the start, ms since the last one; zoom (pixels of the screen a pixel of the world); moves 0 still, 1 the view slides, 2 it zooms, 3 it zoomed a moment ago (the finer land and trees come then); fresh: 1 drawn anew,
 * 0 the last picture shown again; menu: 1 while the menu is open; speed; land missing in view, asked for, being made;
 * pictures of buildings and trees (sprites) and of trains (bodies) asked for or being made. */
export const NOTES = ['t', 'dt', 'zoom', 'moves', 'fresh', 'menu', 'speed', 'missing', 'queued', 'busy', 'sprites', 'bodies'];
const LONGEST = 300e3, TRIM = 10e3;      // ms kept; and how much more before the oldest are dropped

export class Perf {
  constructor(clock = () => performance.now()) { this.clock = clock; this.on = false; this.wraps = []; this.cols = null; }

  start() {
    this.on = true; this.cols = Object.fromEntries([...NOTES, ...PARTS].map(k => [k, []])); this.memory = []; this.sum = new Float64Array(PARTS.length); this.stack = []; this.from = this.clock();
    this.began = this.last = null; this.now = null; this.cut = 0;
  }
  /** Takes all clocks off; what was measured stays in cols. */
  stop() {
    this.on = false; this.stack = [];
    for (const { obj, name, own, was } of this.wraps.splice(0).reverse()) if (own) obj[name] = was; else delete obj[name];
  }
  get seconds() { const t = this.cols?.t; return t?.length ? (t[t.length - 1] - t[0]) / 1000 : 0; }

  /** Count what has passed for the part at work, then let another one begin. */
  turn() { const t = this.clock(), at = this.stack.length ? this.stack[this.stack.length - 1] : -1; if (at >= 0) this.sum[at] += t - this.from; this.from = t; }
  enter(part) { this.turn(); this.stack.push(part); }
  leave() { this.turn(); this.stack.pop(); }
  /** In the frame loop: from here on it is this part's time (null: nobody's, until the next). */
  at(part) { if (!this.on) return; this.turn(); this.stack.length = 0; if (part) this.stack.push(PARTS.indexOf(part)); }

  /** Put a clock around a method of obj. Once; until stop(). */
  wrap(obj, name, part) {
    if (!this.on || typeof obj?.[name] !== 'function' || obj[name].timed) return;
    const own = Object.hasOwn(obj, name) || accessor(obj, name), was = obj[name], k = PARTS.indexOf(part), me = this;
    const f = function (...a) { if (!me.on) return was.apply(this, a); me.enter(k); try { return was.apply(this, a); } finally { me.leave(); } };
    f.timed = true; obj[name] = f; this.wraps.push({ obj, name, own, was });
  }

  /** A new picture begins: the last one's row is done. now: the browser's time for it. */
  picture(now) {
    if (!this.on) return; this.turn(); const C = this.cols;
    if (this.last !== null && this.now) {
      this.began ??= this.last; C.t.push(round(this.last - this.began)); C.dt.push(round(now - this.last)); for (const k of NOTES.slice(2)) C[k].push(this.now[k] ?? 0);
      PARTS.forEach((p, i) => C[p].push(round(this.sum[i], 100)));
      if (C.t[C.t.length - 1] - C.t[0] > LONGEST + TRIM) { const from = C.t[C.t.length - 1] - LONGEST, n = C.t.findIndex(t => t >= from); for (const k in C) C[k].splice(0, n); this.memory = this.memory.filter(m => m[0] >= from); }
    }
    this.sum.fill(0); this.last = now; this.now = null;
  }
  /** What the picture just drawn was like (NOTES from zoom on). */
  note(now) { if (this.on) this.now = now; }
  /** Megabytes in use, where the browser tells. */
  remember(mb) { if (this.on && this.last !== null) this.memory.push([Math.round(this.last - (this.began ?? this.last)), mb]); }

  /** All that was measured, the last five minutes at most, with what the caller adds (the device, the settings). */
  data(about = {}) {
    const C = this.cols, end = C.t[C.t.length - 1] ?? 0, n = Math.max(0, C.t.findIndex(t => t >= end - LONGEST)), pictures = {}; for (const k in C) pictures[k] = C[k].slice(n);
    return { format: 'stoomlijn-perf', v: 1, ...about, parts: PARTS, memory: this.memory.filter(m => m[0] >= end - LONGEST), pictures };
  }
}
const round = (v, by = 10) => Math.round(v * by) / by;
/** A setter somewhere up the line (a worker's onmessage): to be set back, not deleted. */
function accessor(obj, name) { for (let o = obj; o; o = Object.getPrototypeOf(o)) { const d = Object.getOwnPropertyDescriptor(o, name); if (d) return !!d.set; } return false; }
