// The buildings at 2x and 4x (PLAN §75) and the parts of the works (§77): sprites of their own, made by two workers from the same recipes the land's images use
// at 1x, and put over images of the land without them (terrain.js BARE). At 4x the sprites for 2x come first, as they are made
// in a quarter of the time. A chunk goes over to its bare image when all its buildings have a sprite; until then it stays.
import { CHUNK, LEVEL_Z } from '../sim/map.js';
import { KINDS, thingsOf } from './objects.js';
import { FineSprites } from './finesprites.js';
import { siteName } from './finemake.js';
import { inShade, shaded } from './light.js';
import { white, dimmed, snowNow } from './snow.js';

const REACH = [-14, 7];                       // how far below and above a building's foot the land it throws its shadow on may lie

const NEAR = 3;                               // tiles the shadow of the tallest chimney reaches
/** What tells the things on the land apart: two parts of a works can have the same middle. */
export const idOf = t => `${t.kind},${t.X},${t.Y}`;

export class Buildings {
  constructor(map, sprites = new FineSprites({ budgetMB: 40, workers: 2 })) {
    this.map = map; this.sprites = sprites; this.chunks = new Map(); this.waiting = 0; this.scale = 2; this.mask = new Uint8Array(0);
    map.onChange((x0, y0, x1, y1) => { for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) this.chunks.delete(`${x},${y}`); });
  }

  /** The buildings standing in a chunk or so near that their shadow falls on it: that shadow is not in its bare image either. */
  thingsIn(cx, cy) {
    const key = `${cx},${cy}`; let list = this.chunks.get(key); if (list) return list;
    const m = this.map, x0 = cx * CHUNK, y0 = cy * CHUNK, x1 = x0 + CHUNK, y1 = y0 + CHUNK;
    const edge = (ex, ey, r) => { const a = m.corner(Math.floor(ex), Math.floor(ey)), b = r ? m.corner(ex, Math.floor(ey) + 1) : m.corner(Math.floor(ex) + 1, ey); return (a + b) / 2 * LEVEL_Z; };
    list = m.objectsIn(x0 - NEAR, y0 - NEAR, x1 - 1 + NEAR, y1 - 1 + NEAR).flatMap(o => thingsOf(o, edge)).filter(t => { const K = KINDS[t.kind], w = t.rot & 1 ? K.depth : K.len, h = t.rot & 1 ? K.len : K.depth; return t.fx < x1 + NEAR && t.fy < y1 + NEAR && t.fx + w > x0 - NEAR && t.fy + h > y0 - NEAR; })
      .map(t => ({ ...t, name: siteName(t.kind, t.v, t.dress), id: idOf(t) }));
    if (this.chunks.size > 200) this.chunks.clear();
    this.chunks.set(key, list); return list;
  }

  best(t, S = this.scale) { const at = s => this.sprites.exact(t.name, t.rot, s); return (S === 4 && at(4)) || at(2); }
  /** Has every building that shows or throws its shadow in this chunk a sprite? */
  ready(cx, cy) { const list = this.thingsIn(cx, cy); return list.length > 0 && list.every(t => this.best(t)); }

  /** Ask for the sprites of these chunks, those nearest (X, Y) first. */
  ask(chunks, S, X, Y) {
    const q = this.sprites; this.scale = S; q.frame(); this.waiting = 0;
    for (const [cx, cy] of chunks) for (const t of this.thingsIn(cx, cy)) {
      const far = Math.hypot(t.X - X, t.Y - Y) / 1e5;
      if (!this.best(t)) { this.waiting++; q.ask(t.name, t.rot, far, 2); } else if (S === 4 && !q.exact(t.name, t.rot, 4)) { this.waiting++; q.ask(t.name, t.rot, 1 + far, 4); }
    }
    if (this.waiting) { q.open(); q.pump(); }
  }

  /** The next size, S, of what stands in these chunks, before anyone zooms in to it: after all that is on the screen, while there is room. */
  ahead(chunks, S, X, Y) {
    const q = this.sprites; if (!q.room) return;
    for (const [cx, cy] of chunks) for (const t of this.thingsIn(cx, cy)) if (!q.exact(t.name, t.rot, S)) q.ask(t.name, t.rot, 5 + Math.hypot(t.X - X, t.Y - Y) / 1e5, S);
    q.open(); q.pump();
  }

  /** Draw them into `frame` (S pixels a unit, its origin at world pixel ox, oy) where the land is bare (chunks.js compose); done: the shadows' mask. */
  draw(frame, S, ox, oy, bare, done = null) {
    if (!bare?.size) return;
    if (!done) { const n = frame.W * frame.H; if (this.mask.length !== n) this.mask = new Uint8Array(n); else this.mask.fill(0); done = this.mask; }
    const all = new Map(), dark = new Set(); for (const [key, img] of bare) { for (const t of this.thingsIn(...key.split(',').map(Number))) all.set(t.id, t); for (const id of img.shade) dark.add(id); }
    const list = [];
    for (const t of all.values()) {
      const m = this.best(t, S); if (!m) continue; const u = m.S === S ? 1 : S / m.S, x = Math.round((t.X - t.Y - ox) * S), y = Math.round(((t.X + t.Y) / 2 - t.Z - oy) * S);
      if (t.shadow && !dark.has(t.id)) frame.shadow(m.ground, x, y, t.Z, S, oy, inShade, done, u, REACH);
      const s = m.spr; if (x + (s.ox + s.w) * u > 0 && y + (s.oy + s.h) * u > 0 && x + s.ox * u < frame.W && y + s.oy * u < frame.H) list.push([t.X + t.Y, t, m, x, y, u]);
    }
    list.sort((a, b) => b[0] - a[0]);          // the nearest first: what they hide is not drawn
    for (const [, t, m, x, y, u] of list) {
      const w = white(m.spr, snowNow()), s = dark.has(t.id) ? dimmed(w, shaded) : w, d = t.X + t.Y + t.Z;
      if (u > 1) frame.compUp(s, x, y, d, u); else frame.lay(s, m.rows ||= rowsOf(m.spr), x, y, d);
    }
  }
  dispose() { this.sprites.dispose(); this.chunks.clear(); }
}

/** Where each row of a sprite begins and ends. */
export function rowsOf({ w, h, dep }) {
  const rows = new Int16Array(2 * h);
  for (let y = 0; y < h; y++) { let a = 0, b = w; const r = y * w; while (a < w && dep[r + a] === -Infinity) a++; while (b > a && dep[r + b - 1] === -Infinity) b--; rows[2 * y] = a; rows[2 * y + 1] = b; }
  return rows;
}
