// What stands on the land inside a terrain chunk: trees, rocks and buildings. Their shadows
// on the ground (a 1-unit grid over the chunk, cast in from up to a few tiles outside) and
// their sprites, drawn before the ground so the ground they hide is never shaded.
import { TILE, LEVEL_Z } from '../sim/map.js';
import { plantsIn, treeLook, treeFoot } from './trees.js';
import { shapeOf } from './season.js';
import { sheds } from '../models/scenery/year.js';
import { hash } from './voxel.js';
import { white, dimmed, coverAt } from './snow.js';
import { inShade as dim, shaded } from './light.js';
import { objectsIn } from './objects.js';
import { spanShadows } from './bridges.js';
import { SHADOW_EPS, landOf, smooth } from './terrainfx.js';

/** Everything on chunk data d, and its shadow grid. under(X, Y, Z): is that point shaded (no Z: on the ground)? */
export function props(d) {
  const { n, x0, y0 } = d, trees = plantsIn(d, 2), objs = objectsIn(d), gw = n * TILE, GX = x0 * TILE, GY = y0 * TILE;
  const spans = (d.track?.spans || []).filter(sp => sp.kind !== 'tunnel'), any = trees.length || objs.length || spans.length, tsh = any ? new Uint8Array(gw * gw) : null, tshTile = new Uint8Array(n * n);
  const shape = shapeOf(d.season), litter = shape.litter ? fallen(trees, shape.litter, GX, GY, gw) : null;
  const cast = (foot, X, Y) => {
    const bx = Math.floor(X) - GX, by = Math.floor(Y) - GY;
    for (let q = 0; q < foot.length; q += 2) {
      const x = bx + foot[q], y = by + foot[q + 1];
      if (x >= 0 && y >= 0 && x < gw && y < gw) { tsh[y * gw + x] = 1; tshTile[(y >> 4) * n + (x >> 4)] = 1; }
    }
  };
  if (!d.sunless) for (const t of trees) cast(treeFoot(t.id, shape.as), t.X, t.Y);
  if (!d.sunless) for (const o of objs) if (o.shadow) cast(o.look.foot, o.X, o.Y);
  const landZ = landOf(d), far = 8 * TILE;
  if (spans.length && !d.sunless) spanShadows(spans, landZ, (X, Y) => {        // 2: a bridge's shadow, which lies on the ground, not on the bridge itself
    const x = Math.floor(X) - GX, y = Math.floor(Y) - GY;
    if (x >= 0 && y >= 0 && x < gw && y < gw && !tsh[y * gw + x]) { tsh[y * gw + x] = 2; tshTile[(y >> 4) * n + (x >> 4)] = 1; }
  }, (X, Y) => X > GX - far && Y > GY - far && X < GX + gw + far && Y < GY + gw + far);
  const under = (X, Y, Z = null) => {
    let x = Math.floor(X) - GX, y = Math.floor(Y) - GY;
    x = x < 0 ? 0 : x >= gw ? gw - 1 : x; y = y < 0 ? 0 : y >= gw ? gw - 1 : y;
    const s = tsh[y * gw + x];
    return s === 1 || (s === 2 && (Z === null || Z < landZ(X, Y) + 4));
  };
  return { trees, objs, tshTile, under, litter, plants: [] };
}

/** Patches of 0..1 over 256 x 256 units, for where leaves lie. */
let strewn = null;
const patches = () => strewn ||= Float32Array.from({ length: 65536 }, (_, k) => 0.8 * smooth((k & 255) / 2.6, (k >> 8) / 2.6) + 0.2 * hash(k & 255, k >> 8));
/** Leaves on the ground under the trees that shed them, thickest near the trunk, in patches: (X, Y) -> bool; null: none here. */
function fallen(trees, much, GX, GY, gw) {
  let g = null; const P = patches(), most = 0.35 + much * 0.65;
  for (const { X, Y, id } of trees) {
    const r = sheds(id) * 1.6; if (!r || X < GX - r || Y < GY - r || X > GX + gw + r || Y > GY + gw + r) continue; g ||= new Uint8Array(gw * gw);
    for (let y = Math.max(0, Math.floor(Y - r) - GY); y < Math.min(gw, Y + r - GY); y++) for (let x = Math.max(0, Math.floor(X - r) - GX); x < Math.min(gw, X + r - GX); x++) {
      const k = y * gw + x; if (g[k]) continue; const dx = x + GX + 0.5 - X, dy = y + GY + 0.5 - Y, left = 1.05 - P[(y + GY & 255) << 8 | x + GX & 255] / most; if (left > 0 && dx * dx + dy * dy < Math.min(1, left * left) * r * r) g[k] = 1;
    }
  }
  return g && ((X, Y) => { const x = Math.floor(X) - GX, y = Math.floor(Y) - GY; return x >= 0 && y >= 0 && x < gw && y < gw && g[y * gw + x] === 1; });
}

/** Shadow height (levels) at a point (u, v in tiles from the chunk corner) from the corner field. */
export function shadowAt(SF, n, u, v) {
  u = u < 0 ? 0 : u > n ? n : u; v = v < 0 ? 0 : v > n ? n : v;
  const i = Math.min(n - 1, Math.floor(u)), j = Math.min(n - 1, Math.floor(v)), a = u - i, c = v - j, w = n + 1, k = j * w + i;
  return (SF[k] * (1 - a) + SF[k + 1] * a) * (1 - c) + (SF[k + w] * (1 - a) + SF[k + w + 1] * a) * c;
}

/**
 * Draw the trees and rocks on the chunk's own tiles and the building pixels that belong to
 * its tiles into the image (b: bounds; col, dep, wat: its buffers). SF: the land's shadow field.
 */
export function drawProps(d, P, b, col, dep, wat, SF) {
  const { n, x0, y0 } = d, w = b.w, h = b.h, cover = coverAt(d.season);
  const inShade = (X, Y, Z) => SF && shadowAt(SF, n, X / TILE - x0, Y / TILE - y0) - Z / LEVEL_Z > SHADOW_EPS;
  for (let q = P.trees.length - 1; q >= 0; q--) {              // the nearest first
    const t = P.trees[q]; if (t.i < 0 || t.j < 0 || t.i >= n || t.j >= n) continue;
    const night = inShade(t.X, t.Y, t.Z); if (P.plants) { P.plants.push(t.X, t.Y, t.Z, t.id, night ? 1 : 0); if (d.bare) continue; }
    const look = white(treeLook(t.id, d.season), cover), s = night ? dimmed(look, dim) : look;
    const sx = Math.round(t.X - t.Y) + s.ox - b.x, sy = Math.round((t.X + t.Y) / 2 - t.Z) + s.oy - b.y, D0 = t.X + t.Y + t.Z;
    for (let y = Math.max(0, -sy), ye = Math.min(s.h, h - sy); y < ye; y++) {
      const x0 = Math.max(s.rows[2 * y], -sx), xe = Math.min(s.rows[2 * y + 1], w - sx);
      for (let q = y * s.w + x0, e = y * s.w + xe, k = (sy + y) * w + sx + x0; q < e; q++, k++) { const D = D0 + s.dep[q]; if (D > dep[k]) { dep[k] = D; col[k] = s.col[q]; } }      // (land and water come later)
    }
  }
  for (const o of P.objs) {
    const L = o.look, s = white(L.spr, cover), ow = L.w, dark = dimmed(s, shaded);
    // which of its footprint tiles are this chunk's, and which of those lie in the land's shadow
    const mine = new Int8Array(L.w * L.h);
    let some = false;
    for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) {
      const tx = o.fx + i - x0, ty = o.fy + j - y0;
      if (tx < 0 || ty < 0 || tx >= n || ty >= n) continue;
      mine[j * ow + i] = inShade((o.fx + i + 0.5) * TILE, (o.fy + j + 0.5) * TILE, o.Z) ? 2 : 1; some = true;
    }
    if (!some) continue;
    const sx = Math.round(o.X - o.Y) + s.ox - b.x, sy = Math.round((o.X + o.Y) / 2 - o.Z) + s.oy - b.y, D0 = o.X + o.Y + o.Z;
    for (let y = 0; y < s.h; y++) {
      const py = sy + y;
      if (py < 0 || py >= h) continue;
      for (let x = 0; x < s.w; x++) {
        const k0 = y * s.w + x, t = L.own[k0];
        if (t < 0 || !mine[t]) continue;
        const px = sx + x;
        if (px < 0 || px >= w) continue;
        const k = py * w + px, D = D0 + s.dep[k0];
        if (D > dep[k]) { dep[k] = D; col[k] = mine[t] === 2 ? dark.col[k0] : s.col[k0]; wat[k] = 0; }
      }
    }
  }
}
