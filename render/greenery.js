// Trees and bushes at 2x and 4x (PLAN §81): sprites made by the same two workers as the buildings' and put over images of the land
// without them. What grows in a chunk its own image says (terrain.js: plants), so it is always just what was drawn at 1x.
// A wood is hundreds of large sprites, so they have a layer of their own that moves along with the view: only what comes into
// sight is drawn, then the layer goes over the land by depth.
import { rowsOf } from './buildings.js';
import { BARE } from './terrain.js';
import { inShade } from './light.js';
import { white, dimmed, snowNow } from './snow.js';
import { ROCK } from './boulder.js';
import { stepOf } from '../models/scenery/year.js';

const EVERY = 8;                              // pictures between two times that finer sprites, as they arrive, replace those for 2x
const LEFT = 24, UP = 42, DOWN = 14;          // how far (units) a tree reaches from its foot
/** A look's name for render/finemake.js, at a step of the year (none: summer). */
export const plantName = (id, stage) => (stage === undefined || id >= ROCK ? `~${id}` : `~${id}.${stepOf(id, stage)}`);

/** Move what is in a W x H buffer dx, dy pixels to the left and up; what comes in is filled with v. */
export function scroll(a, W, H, dx, dy, v) {
  const from = dy >= 0 ? 0 : H - 1, step = dy >= 0 ? 1 : -1;
  for (let n = 0, y = from; n < H; n++, y += step) {
    const s = y + dy, r = y * W; if (s < 0 || s >= H) { a.fill(v, r, r + W); continue; }
    const x0 = Math.max(0, dx), x1 = Math.min(W, W + dx); a.copyWithin(r + x0 - dx, s * W + x0, s * W + x1);
    if (dx > 0) a.fill(v, r + W - dx, r + W); else if (dx < 0) a.fill(v, r, r - dx);
  }
}

export class Greenery {
  constructor(chunks, sprites) { this.chunks = chunks; this.sprites = sprites; this.waiting = 0; this.looks = new WeakMap(); this.layer = null; this.drawn = 0; this.season = undefined; this.was = undefined; }
  /** Another step of the year; what the last one had shows until the new sprites are there. */
  setSeason(stage) { if (stage === this.season) return; this.was = this.season; this.season = stage; if (this.layer) this.layer.S = 0; }
  /** The looks in a chunk, or null while no image of it is there. */
  looksIn(cx, cy) {
    const at = L => this.chunks.cache.get(`${cx},${cy},${L}`)?.img, img = at(0) || at(BARE); if (!img?.plants) return null;
    let l = this.looks.get(img); if (!l) { const s = new Set(); for (let k = 3; k < img.plants.length; k += 5) s.add(img.plants[k]); this.looks.set(img, l = [...s]); } return l;
  }
  made(id, S, stage) { const n = plantName(id, stage); return (S === 4 && this.sprites.exact(n, 0, 4)) || this.sprites.exact(n, 0, 2); }
  /** The best sprite there is; old: also that of the step before. */
  best(id, S, old = false) { return this.made(id, S, this.season) || (old ? this.made(id, S, this.was) : null); }
  /** Can this chunk go without its trees: has each look a sprite? */
  ready(cx, cy) { const l = this.looksIn(cx, cy); return !!l && l.every(id => this.best(id, 2, true)); }
  any(cx, cy) { return !!this.looksIn(cx, cy)?.length; }

  /** Ask for the looks of these chunks, after the buildings' sprites (Buildings.ask, which begins the picture). */
  ask(chunks, S) {
    const q = this.sprites, seen = new Set(); this.waiting = 0;
    for (const [cx, cy] of chunks) for (const id of this.looksIn(cx, cy) || []) {
      if (seen.has(id)) continue; seen.add(id); const n = plantName(id, this.season);
      if (!this.best(id, 2)) { this.waiting++; q.ask(n, 0, 0.5, 2); } else if (S === 4 && !q.exact(n, 0, 4)) { this.waiting++; q.ask(n, 0, 1.5, 4); }
    }
    if (this.waiting) { q.open(); q.pump(); }
  }

  /** The next size of the trees in these chunks, before it is needed (Buildings.ahead). */
  ahead(chunks, S) { const q = this.sprites; if (q.room) for (const [cx, cy] of chunks) for (const id of this.looksIn(cx, cy) || []) { const n = plantName(id, this.season); if (!q.exact(n, 0, S)) q.ask(n, 0, 5.5, S); } }

  /** Draw them into `frame` (S pixels a unit, its origin at world pixel ox, oy) where the land is bare (chunks.js compose). */
  draw(frame, S, ox, oy, bare) {
    const { W, H } = frame; let L = this.layer;
    if (!bare?.size) { this.layer = null; return; }
    const same = L && L.S === S && L.W === W && L.H === H, dx = same ? (ox - L.ox) * S : 0, dy = same ? (oy - L.oy) * S : 0;
    let anew = !same || Math.abs(dx) >= W / 2 || Math.abs(dy) >= H / 2 || (L.coarse.size && (!this.waiting || ++L.age > EVERY) && [...L.coarse].some(id => { const m = this.best(id, S); return m && (m.S === S || L.late.has(id)); }));
    const fresh = []; if (!anew) {
      for (const [key, img] of bare) { const was = L.has.get(key); if (was === img) continue; if (was) anew = true; else fresh.push(img); }
      for (const key of L.has.keys()) if (!bare.has(key)) { const r = this.chunks.constructor.chunkRect(...key.split(',').map(Number)); if (r[0] < ox + W / S && r[2] > ox && r[1] < oy + H / S && r[3] > oy) anew = true; }      // still in sight, but no longer bare
    }
    if (anew) {
      if (!L || L.W !== W || L.H !== H) L = this.layer = { W, H, FB: new Uint32Array(W * H), FD: new Float32Array(W * H) };
      L.FD.fill(-Infinity); Object.assign(L, { S, ox, oy, coarse: new Set(), late: new Set(), age: 0 }); this.put(L, bare.values(), 0, 0, W, H);
    } else {
      L.ox = ox; L.oy = oy;
      if (dx || dy) {
        scroll(L.FB, W, H, dx, dy, 0); scroll(L.FD, W, H, dx, dy, -Infinity);
        if (dy) this.put(L, bare.values(), 0, dy > 0 ? H - dy : 0, W, dy > 0 ? H : -dy);
        if (dx) this.put(L, bare.values(), dx > 0 ? W - dx : 0, 0, dx > 0 ? W : -dx, H);
      }
      if (fresh.length) this.put(L, fresh, 0, 0, W, H);
    }
    L.has = new Map(bare);
    const { FB, FD } = frame, { FB: tb, FD: td } = L; for (let q = 0; q < td.length; q++) if (td[q] > FD[q]) { FD[q] = td[q]; FB[q] = tb[q]; }
  }

  /** Draw what grows in these images into part x0..x1, y0..y1 of the layer, the nearest first: what they hide is not drawn. */
  put(L, images, x0, y0, x1, y1) {
    const { S, ox, oy, W, FB, FD } = L, list = [];
    for (const { plants: p } of images) for (let k = 0; p && k < p.length; k += 5) {
      const X = p[k], Y = p[k + 1], x = Math.round((X - Y - ox) * S); if (x < x0 - LEFT * S || x > x1 + LEFT * S) continue;
      const y = Math.round(((X + Y) / 2 - p[k + 2] - oy) * S); if (y < y0 - DOWN * S || y > y1 + UP * S) continue;
      const id = p[k + 3], now = this.best(id, S), m = now || this.best(id, S, true); if (!m) continue; if (!now) L.late.add(id); if (m.S < S || !now) L.coarse.add(id); list.push({ d: X + Y + p[k + 2], x, y, m, night: p[k + 4] });
    }
    list.sort((a, b) => b.d - a.d); this.drawn += list.length;
    for (const { d, x, y, m, night } of list) {
      const g = white(m.spr, snowNow()), s = night ? dimmed(g, inShade) : g, { w, h, dep, col } = s, u = S / m.S, bx = x + s.ox * u, by = y + s.oy * u, rows = m.rows ||= rowsOf(m.spr);
      for (let v = Math.max(y0, by), end = Math.min(y1, by + h * u); v < end; v++) {
        const r = Math.floor((v - by) / u), a = Math.max(x0, bx + rows[2 * r] * u), b = Math.min(x1, bx + rows[2 * r + 1] * u);
        if (u === 1) for (let k = r * w + a - bx, q = v * W + a, e = v * W + b; q < e; k++, q++) { const D = dep[k] + d; if (D > FD[q]) { FD[q] = D; FB[q] = col[k]; } }
        else for (let i = a; i < b; i++) { const k = r * w + Math.floor((i - bx) / u), D = dep[k] + d, q = v * W + i; if (D > FD[q]) { FD[q] = D; FB[q] = col[k]; } }
      }
    }
  }
}
