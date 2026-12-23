// What stands on the land inside a terrain chunk: trees, rocks and buildings. Their shadows
// on the ground (a 1-unit grid over the chunk, cast in from up to a few tiles outside) and
// their sprites, drawn before the ground so the ground they hide is never shaded.
import { TILE, LEVEL_Z } from '../sim/map.js';
import { plantsIn, treeLook, ROCK } from './trees.js';
import { objectsIn } from './objects.js';
import { spanShadows } from './bridges.js';
import { SHADOW_EPS, landOf } from './terrainfx.js';

/** Everything on chunk data d, and its shadow grid. under(X, Y, Z): is that point shaded (no Z: on the ground)? */
export function props(d) {
  const { n, x0, y0 } = d, trees = plantsIn(d, 2), objs = objectsIn(d), gw = n * TILE, GX = x0 * TILE, GY = y0 * TILE;
  const spans = (d.track?.spans || []).filter(sp => sp.kind !== 'tunnel'), any = trees.length || objs.length || spans.length, tsh = any ? new Uint8Array(gw * gw) : null, tshTile = new Uint8Array(n * n);
  const cast = (foot, X, Y) => {
    const bx = Math.floor(X) - GX, by = Math.floor(Y) - GY;
    for (let q = 0; q < foot.length; q += 2) {
      const x = bx + foot[q], y = by + foot[q + 1];
      if (x >= 0 && y >= 0 && x < gw && y < gw) { tsh[y * gw + x] = 1; tshTile[(y >> 4) * n + (x >> 4)] = 1; }
    }
  };
  if (!d.sunless) for (const t of trees) cast(treeLook(t.id).foot, t.X, t.Y);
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
  return { trees, objs, tshTile, under, plants: [] };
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
  const { n, x0, y0 } = d, w = b.w, h = b.h;
  const inShade = (X, Y, Z) => SF && shadowAt(SF, n, X / TILE - x0, Y / TILE - y0) - Z / LEVEL_Z > SHADOW_EPS;
  for (let q = P.trees.length - 1; q >= 0; q--) {              // the nearest first
    const t = P.trees[q]; if (t.i < 0 || t.j < 0 || t.i >= n || t.j >= n) continue;
    const night = inShade(t.X, t.Y, t.Z); if (P.plants && t.id < ROCK) { P.plants.push(t.X, t.Y, t.Z, t.id, night ? 1 : 0); if (d.bare) continue; }
    const look = treeLook(t.id), s = night ? look.dark : look.spr;
    const sx = Math.round(t.X - t.Y) + s.ox - b.x, sy = Math.round((t.X + t.Y) / 2 - t.Z) + s.oy - b.y, D0 = t.X + t.Y + t.Z;
    for (let y = Math.max(0, -sy), ye = Math.min(s.h, h - sy); y < ye; y++) {
      const x0 = Math.max(s.rows[2 * y], -sx), xe = Math.min(s.rows[2 * y + 1], w - sx);
      for (let q = y * s.w + x0, e = y * s.w + xe, k = (sy + y) * w + sx + x0; q < e; q++, k++) { const D = D0 + s.dep[q]; if (D > dep[k]) { dep[k] = D; col[k] = s.col[q]; } }      // (land and water come later)
    }
  }
  for (const o of P.objs) {
    const L = o.look, s = L.spr, ow = L.w;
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
        if (D > dep[k]) { dep[k] = D; col[k] = mine[t] === 2 ? L.dark.col[k0] : s.col[k0]; wat[k] = 0; }
      }
    }
  }
}
