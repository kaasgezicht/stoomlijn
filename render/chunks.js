// Terrain chunk images: requested from a pool of workers, kept in an LRU cache
// within a memory budget, and composited into the frame with depth.
import { CHUNK, TILE, LEVEL_Z, MAX_LEVEL, GROUND, TRACK_PAD } from '../sim/map.js';
import { SKIRT, ABOVE, SIDE, BARE, WORKS2, WORKS4 } from './terrain.js';
import { shapeAt } from './season.js';
import { snowStep } from './snow.js';
import { layPieces } from './pen.js';
import { looksOf } from './objects.js';
import { standIn, layOther } from './standin.js';
import { stampedInit } from '../workers/load.js';

const LEAD = 60;                     // frames the ring outside the view looks ahead: chunks the view moves towards come first

const QUIET = 1200;                  // ms without a chunk to draw before buildings are made ahead
const AHEAD = 2;                     // chunks a worker has at once: the next one waits there, so it never idles until a frame ends

export class ChunkCache {
  constructor(map, { workers = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 1)), budgetMB = 160 } = {}) {
    this.map = map;
    this.cache = new Map();          // key -> { img, bytes, used, stale }
    this.queue = new Map();          // key -> { cx, cy, level, prio }
    this.busy = new Set();           // keys being drawn
    this.budget = budgetMB * 1024 * 1024;
    this.bytes = 0;
    this.stats = { drawn: 0, ms: 0 };
    this.frameNo = 0; this.asked = 0; this.timer = 0;
    this.move = { x: 0, y: 0, vx: 0, vy: 0, level: -1 };       // the view's middle and its movement per frame (world px)
    this.onArrive = () => {};
    this.brief = false;              // the view zooms out through this level: what it lacks is not worth making, the next one is
    this.sunless = false;            // draw the land without cast shadows (render/sunlight/ adds them)
    this.season = undefined;         // the step of the year (render/season.js)
    this.version = new Map();        // chunk "cx,cy" -> edit count, so old results are not shown as new
    this.carries = new Map();        // chunk -> has it track or made slopes, drawn finer at 2x and 4x?
    this.pool = [];
    const init = stampedInit('./render/terrain.js'), url = new URL(init.map['./workers/chunk.worker.js'] || './workers/chunk.worker.js', init.base);
    for (let i = 0; i < workers; i++) {
      const w = new Worker(url, { type: 'module' });
      const slot = { w, ready: false, jobs: 0, looks: 0 };      // looks: how many buildings it has made ahead
      w.onmessage = e => this.receive(slot, e.data);
      w.postMessage({ init });
      this.pool.push(slot);
    }
    map.onChange((x0, y0, x1, y1) => {
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
        const ck = `${cx},${cy}`;
        this.version.set(ck, (this.version.get(ck) || 0) + 1); this.carries.delete(ck);
        for (let L = 0; L <= WORKS4; L++) { const e = this.cache.get(`${ck},${L}`); if (e) { e.stale = true; e.old = false; } }
      }
    });
  }

  /** With or without cast shadows from now on: all is drawn anew, the old stays until then. */
  setSunless(on) { if (on === this.sunless) return; this.sunless = on; for (const e of this.cache.values()) e.stale = true; this.queue.clear(); }
  /** Another step of the year: the images that look different now are drawn anew, a few at a time after all that is missing; the old ones stay until then. */
  setSeason(stage) {
    if (stage === this.season) return; const shape = shapeAt(stage) !== shapeAt(this.season), snow = snowStep(stage) !== snowStep(this.season), first = this.season === undefined; this.season = stage;
    if (first) for (const s of this.pool) if (s.ready) s.w.postMessage({ warm: stage });      // its trees, before the first chunk needs them
    for (const [k, e] of this.cache) { const L = +k.split(',')[2]; if ((L < BARE || (L === BARE && shape) || (L > BARE && snow)) && !e.stale) e.stale = e.old = true; }
  }
  /** What a chunk's image is made from: changes with every edit, with the light and the season (a bare image only with the shape of the trees: its colours come later, render/fineland.js). */
  idOf(cx, cy, level) { return `${this.version.get(`${cx},${cy}`) || 0} ${this.sunless} ${level < BARE ? this.season : level === BARE ? shapeAt(this.season) : snowStep(this.season)}`; }

  /** Stop the workers and free the cache (when the game is replaced). */
  dispose() {
    clearTimeout(this.timer); for (const s of this.pool) s.w.terminate();
    this.pool = []; this.cache.clear(); this.queue.clear(); this.busy.clear(); this.bytes = 0;
  }

  receive(slot, msg) {
    if (msg.ready) { slot.ready = true; if (this.season !== undefined) slot.w.postMessage({ warm: this.season }); this.pump(); return; }
    slot.jobs--; if (msg.made) { this.pump(); return; }
    this.busy.delete(msg.key);
    this.stats.drawn++; this.stats.ms += msg.ms;
    const [cx, cy, level] = msg.key.split(',').map(Number);
    if (msg.id !== this.idOf(cx, cy, level)) { this.pump(); return; }   // edited meanwhile
    this.keep(msg.key, msg.img);
    if (msg.next) { const k = `${cx},${cy},${+msg.key.split(',')[2] + 1}`; this.keep(k, msg.next); this.queue.delete(k); }
    this.evict();
    this.onArrive();
    this.pump();
  }

  keep(key, img) {
    const old = this.cache.get(key), bytes = img.pieces ? img.pieces.length * 32768 : img.col.byteLength + img.dep.byteLength + img.wat.byteLength + img.rows.byteLength + (img.plants?.byteLength || 0);
    if (old) this.bytes -= old.bytes;
    this.cache.set(key, { img, bytes, used: this.frameNo, stale: false });
    this.bytes += bytes;
  }

  evict() {
    if (this.bytes <= this.budget) return;
    const old = [...this.cache.entries()].filter(([, e]) => e.used < this.frameNo).sort((a, b) => a[1].used - b[1].used);
    for (const [k, e] of old) { if (this.bytes <= this.budget * 0.85) break; this.cache.delete(k); this.bytes -= e.bytes; }
  }

  pump() {
    for (let n = 0; n < AHEAD; n++) for (const slot of this.pool) {          // every worker one, then every worker its next
      if (!slot.ready || slot.jobs > n || !this.queue.size) continue;
      let best = null;
      for (const [k, q] of this.queue) if (!best || q.prio < best[1].prio) best = [k, q];
      const [key, q] = best;
      this.queue.delete(key); this.asked = performance.now();
      this.busy.add(key);
      slot.jobs++;
      const out = q.level < 2 ? this.cache.get(`${q.cx},${q.cy},${q.level + 1}`) : null, data = this.map.chunkData(q.cx, q.cy); if (this.sunless) data.sunless = true; data.season = this.season;
      slot.w.postMessage({ id: this.idOf(q.cx, q.cy, q.level), key, next: !out || out.stale, level: q.level, data });
    }
    this.spare();
  }

  /** No land asked for in a while: every worker makes a building it has not met yet, one at a time. */
  spare() {
    if (this.queue.size || this.busy.size || !this.stats.drawn) return; const wait = this.asked + QUIET - performance.now();
    if (wait > 0) { this.timer ||= setTimeout(() => { this.timer = 0; this.spare(); }, wait + 20); return; } this.looks ||= looksOf(this.map);
    for (const s of this.pool) if (s.ready && !s.jobs && s.looks < this.looks.length) { s.jobs++; s.w.postMessage({ look: this.looks[s.looks++] }); }
  }

  /** Screen bounds (world px) a chunk can cover. */
  static chunkRect(cx, cy) {
    const X0 = cx * CHUNK * TILE, Y0 = cy * CHUNK * TILE, S = CHUNK * TILE;
    return [X0 - Y0 - S - SIDE, (X0 + Y0) / 2 - MAX_LEVEL * LEVEL_Z - ABOVE, X0 - Y0 + S + SIDE, (X0 + Y0) / 2 + S + SKIRT * LEVEL_Z];
  }

  /** Chunks whose bounds meet the view rectangle [x0, y0, x1, y1] (world px). */
  visible(x0, y0, x1, y1) {
    const pts = [];
    for (const sx of [x0 - SIDE, x1 + SIDE]) for (const sy of [y0, y1]) for (const z of [-ABOVE, MAX_LEVEL * LEVEL_Z + SKIRT * LEVEL_Z + ABOVE]) {
      pts.push([(sx + 2 * (sy + z)) / 2, (2 * (sy + z) - sx) / 2]);
    }
    const S = CHUNK * TILE, m = this.map;
    const cx0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p[0])) / S) - 1), cx1 = Math.min(m.cw - 1, Math.floor(Math.max(...pts.map(p => p[0])) / S) + 1);
    const cy0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p[1])) / S) - 1), cy1 = Math.min(m.ch - 1, Math.floor(Math.max(...pts.map(p => p[1])) / S) + 1);
    const out = [];
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const r = ChunkCache.chunkRect(cx, cy);
      if (r[2] >= x0 && r[0] <= x1 && r[3] >= y0 && r[1] <= y1) out.push([cx, cy]);
    }
    return out;
  }

  /** Does anything in this chunk carry track, or hold up a slope? Then its finer pieces are asked for. */
  carriesTrack(cx, cy) {
    const key = `${cx},${cy}`; let is = this.carries.get(key); if (is !== undefined) return is;
    const m = this.map, x0 = cx * CHUNK, y0 = cy * CHUNK, T = m.track?.area(x0, y0, CHUNK, 1); is = !!T && (T.bits.some(b => b) || !!T.spans?.length) || !!m.track?.area(x0, y0, CHUNK, TRACK_PAD)?.spans.some(s => s.kind === 'tunnel');      // the walls beside a tunnel's mouth reach far
    for (let y = y0; y < y0 + CHUNK && !is; y++) for (let x = x0; x < x0 + CHUNK && !is; x++) if (m.inside(x, y) && m.groundAt(x, y) === GROUND.earth) { const c = m.tileCorners(x, y); is = Math.max(...c) - Math.min(...c) > 1; }
    this.carries.set(key, is); return is;
  }

  /** The finer pieces of a chunk for S pixels a unit: { img, fresh }, asked for if need be; of the other size while these are not there. */
  works(cx, cy, S, prio = 0) {
    const level = S === 4 ? WORKS4 : WORKS2, key = `${cx},${cy},${level}`, e = this.cache.get(key); if ((!e || e.stale) && !this.busy.has(key)) this.queue.set(key, { cx, cy, level, prio });
    const f = e || this.cache.get(`${cx},${cy},${S === 4 ? WORKS2 : WORKS4}`); if (f) f.used = this.frameNo; return f ? { img: f.img, fresh: !!e && !e.stale } : null;
  }

  /** The pieces of the chunks shown bare, into a frame of S pixels a unit whose corner is world pixel (ox, oy). Returns how many are to come finer yet. */
  layWorks(frame, S, ox, oy, bare) {
    let waiting = 0; for (const key of bare.keys()) { const [cx, cy] = key.split(',').map(Number); if (!this.carriesTrack(cx, cy)) continue; const w = this.works(cx, cy, S); if (!w?.fresh) waiting++; if (w) layPieces(frame, w.img.pieces, w.img.S, S, ox * S, oy * S); }
    this.pump(); return waiting;
  }

  /**
   * Composite the terrain for a view into frame (in level pixels). ox, oy: frame origin in level px.
   * lut: colours for water codes (render/water.js). bare(cx, cy): is this chunk wanted without its buildings (render/buildings.js)?
   * S: the pixels a unit its finer pieces are wanted at. Until that image is there the usual one shows. What is not there yet is shown by an image of another size (standin.js). Returns { visible, missing, holes (of those, with nothing to show), water, bare: the chunks shown so, "cx,cy" -> img }.
   */
  compose(frame, ox, oy, level, lut, bare = null, S = 1) {
    this.frameNo++;
    const f = 1 << level, { W, H, FB, FD } = frame;
    const vis = this.visible(ox * f, oy * f, (ox + W) * f, (oy + H) * f);
    const ccx = (ox + W / 2) * f, ccy = (oy + H / 2) * f;
    const mv = this.move, dx = ccx - mv.x, dy = ccy - mv.y, jump = mv.level !== level || Math.hypot(dx, dy) > W * f / 4;
    mv.vx = jump ? 0 : mv.vx * 0.8 + dx * 0.2; mv.vy = jump ? 0 : mv.vy * 0.8 + dy * 0.2; mv.x = ccx; mv.y = ccy; mv.level = level;
    const lead = Math.min(LEAD, W * f / (1e-6 + Math.hypot(mv.vx, mv.vy))), acx = ccx + mv.vx * lead, acy = ccy + mv.vy * lead;   // where it will be soon
    const want = new Set();
    const usual = level, ask = (cx, cy, far, level = bare && bare(cx, cy) ? BARE : usual) => {
      const key = `${cx},${cy},${level}`;
      const e = this.cache.get(key);
      if (level === BARE && this.carriesTrack(cx, cy)) {      // what is left out of it comes first, so that no bridge is ever gone for a moment
        want.add(`${cx},${cy},${S === 4 ? WORKS4 : WORKS2}`); const w = this.works(cx, cy, S, Math.hypot(cx - this.map.cw, cy - this.map.ch) / 1e4 + (far ? 1e7 : 0)); if (!w) return null; if (!w.fresh && e) return e;
      }
      want.add(key);
      if (!e && this.brief && level < 2) return this.cache.get(`${cx},${cy},${level + 1}`) || this.busy.has(`${cx},${cy},${level + 1}`) ? (want.add(`${cx},${cy},${level + 1}`), null) : ask(cx, cy, far, level + 1) && null;
      if ((!e || e.stale) && !this.busy.has(key)) {
        const r = ChunkCache.chunkRect(cx, cy);
        this.queue.set(key, { cx, cy, level, prio: Math.hypot((r[0] + r[2]) / 2 - (far ? acx : ccx), (r[1] + r[3]) / 2 - (far ? acy : ccy)) + (far ? 1e7 : 0) + (e?.old ? 1e6 : 0) });
      }
      return e;
    };
    // fetch a ring just outside the view too, so scrolling finds chunks ready
    const mx = W * f * 0.35, my = H * f * 0.35;
    for (const [cx, cy] of this.visible(ox * f - mx, oy * f - my, (ox + W) * f + mx, (oy + H) * f + my)) ask(cx, cy, true);
    let missing = 0, holes = 0, water = false; const shown = new Map();
    for (const [cx, cy] of vis) {
      const naked = bare && bare(cx, cy), a = ask(cx, cy, false), e = a || (bare && this.cache.get(`${cx},${cy},${naked ? usual : BARE}`)) || (naked ? ask(cx, cy, false, usual) : null);
      if (!e) {
        missing++; const other = standIn(L => this.cache.get(`${cx},${cy},${L}`), level); if (!other) { holes++; continue; }
        other[0].used = this.frameNo; if (other[0].img.water) water = true; layOther(frame, other[0].img, other[1], level, ox, oy, lut); continue;
      }
      e.used = this.frameNo; if (e.img.shade) shown.set(`${cx},${cy}`, e.img);
      const im = e.img, bx = im.x - ox, by = im.y - oy;
      const x0 = Math.max(0, -bx), x1 = Math.min(im.w, W - bx), y0 = Math.max(0, -by), y1 = Math.min(im.h, H - by);
      const wat = im.water && lut ? im.wat : null;
      if (wat) water = true;
      const rows = im.rows, code = frame.code;
      for (let y = y0; y < y1; y++) {
        const a = Math.max(x0, rows[2 * y]), e = Math.min(x1, rows[2 * y + 1]);   // this row's pixels
        let k = y * im.w + a, q = (by + y) * W + bx + a;
        if (code) for (let x = a; x < e; x++, k++, q++) { const d = im.dep[k]; if (d > FD[q]) { FD[q] = d; const c = im.wat[k]; code[q] = c; FB[q] = c > 63 && lut ? lut[c] : im.col[k]; } }
        else if (wat) for (let x = a; x < e; x++, k++, q++) { const d = im.dep[k]; if (d > FD[q]) { FD[q] = d; const c = wat[k]; FB[q] = c > 63 ? lut[c] : im.col[k]; } }
        else for (let x = a; x < e; x++, k++, q++) { const d = im.dep[k]; if (d > FD[q]) { FD[q] = d; FB[q] = im.col[k]; } }
      }
    }
    // forget queued chunks that scrolled out of reach
    for (const k of this.queue.keys()) if (!want.has(k)) this.queue.delete(k);
    this.pump();
    return { visible: vis.length, missing, holes, water, bare: shown };
  }

  /** Only the depths, into a strip beside the view, with all that stands there (render/sunlight/around.js). After compose(): what is not there yet is asked for after the view's. Returns how many are missing. */
  depths({ W, H, FD }, ox, oy, level) {
    const f = 1 << level; let missing = 0;
    for (const [cx, cy] of this.visible(ox * f, oy * f, (ox + W) * f, (oy + H) * f)) {
      const key = `${cx},${cy},${level}`, own = this.cache.get(key), e = own || (level ? null : this.cache.get(`${cx},${cy},${BARE}`));
      if (!own && !this.busy.has(key)) this.queue.set(key, { cx, cy, level, prio: 5e6 }); if (!own) missing++; if (!e) continue;
      e.used = this.frameNo; const im = e.img, bx = im.x - ox, by = im.y - oy, x0 = Math.max(0, -bx), x1 = Math.min(im.w, W - bx), { rows, dep } = im;
      for (let y = Math.max(0, -by), n = Math.min(im.h, H - by); y < n; y++) for (let k = y * im.w + Math.max(x0, rows[2 * y]), end = y * im.w + Math.min(x1, rows[2 * y + 1]), q = (by + y) * W + bx + k - y * im.w; k < end; k++, q++) if (dep[k] > FD[q]) FD[q] = dep[k];
    }
    this.pump(); return missing;
  }

  info() {
    return { cached: this.cache.size, mb: +(this.bytes / 1048576).toFixed(1), queued: this.queue.size, busy: this.busy.size,
      drawn: this.stats.drawn, avgMs: this.stats.drawn ? +(this.stats.ms / this.stats.drawn).toFixed(1) : 0 };
  }
}
