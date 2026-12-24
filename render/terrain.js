// Draws one render chunk of terrain into an image with per-pixel depth.
// Pure JS (no DOM): runs in the chunk workers and in Node tests.
//
// Each tile is two flat-shaded triangles between its corner heights; pixels are
// tested at their centres in global screen coordinates with a top-left fill rule,
// and dither/noise use global coordinates too, so chunks join without seams.
// Screen: sx = X - Y, sy = (X + Y)/2 - Z; depth D = X + Y + Z (world units).
// Effects (terrainfx.js): shadows cast by the land, rock layers on steep faces, and a water
// code per pixel (img.wat) that the compositor animates.
import { C, hash, bay, LG } from './voxel.js';
import { TILE, LEVEL_Z, GROUND, FLAG } from '../sim/map.js';
import { smoothAt, shadowField, SHADOW_EPS, FAINT, FULL, strata, waterKind, foamAt } from './terrainfx.js';
import { props, drawProps, shadowAt } from './props.js';
import { thingsOf, edgeHeight } from './objects.js';
import { drawTrack, trackTop, BANK, BANK_GROUND } from './track.js';
import { structures } from './structures.js';
import { WALL, faced, masonry, stoneAt } from './walls.js';
import { GRASS, grassAt, LITTER, LITTER_RAMP } from './season.js';
import { landBlend } from './landblend.js';
import { SNOW, ICE, ICE_GROUND, coverAt, iceAt, depthAt, drift, rough } from './snow.js';
export { warmTrees } from './trees.js';

const ramp = a => a.map(C);
export const RAMPS = {
  [GROUND.grass]: GRASS,
  [GROUND.rock]: ramp(['#45403b', '#5d5650', '#736b62', '#8a8176', '#a39a8c', '#bdb4a5']),
  [GROUND.sand]: ramp(['#6e6040', '#8a7a52', '#a8966a', '#c4b083', '#d9c79c', '#e8d9b4']),
  [GROUND.snow]: SNOW,
  [GROUND.water]: ramp(['#2e5f8a', '#3b78a6', '#4f92c0', '#5d9dc8', '#79b5dc', '#b8e0f2']),
  [GROUND.earth]: ramp(['#43291d', '#5a3826', '#6e4630', '#80553a', '#93623f', '#a8774f']),
  [GROUND.lane]: ramp(['#4a3a28', '#5f4b33', '#76603f', '#8c744d', '#a1895d', '#b59e70']),
  [GROUND.wheat]: ramp(['#5c5420', '#7a6f28', '#9a8c33', '#b8a540', '#d0bd55', '#e2d273']),
  [GROUND.plough]: ramp(['#3a2618', '#4c3220', '#5f3f28', '#714c31', '#835a3a', '#946846']),
  [GROUND.yard]: ramp(['#34363c', '#43464c', '#53565d', '#64686f', '#777b82', '#8b8f96']),   // cinders: cooler than rock
  [GROUND.street]: ramp(['#3f3b38', '#544f4a', '#6a645d', '#807970', '#968e83', '#aba295']),
  [LITTER]: LITTER_RAMP, [ICE_GROUND]: ICE,
  [BANK_GROUND]: BANK,                                                      // no ground of the map: what an embankment is made of
};
const TEX = { [GROUND.grass]: 0.1, [GROUND.rock]: 0.16, [GROUND.sand]: 0.08, [GROUND.snow]: 0.05, [GROUND.water]: 0, [GROUND.earth]: 0.2,
  [GROUND.lane]: 0.16, [GROUND.wheat]: 0.12, [GROUND.plough]: 0.14, [GROUND.yard]: 0.14, [GROUND.street]: 0.08 };
const TRODDEN = { [GROUND.lane]: 0.72, [GROUND.street]: 0.7, [GROUND.yard]: 0.75, [GROUND.rock]: 0.15 };      // how much less snow stays there
// a town's street: setts 4 by 2.7 units in staggered rows, their joints darker
const settsAt = (X, Y) => { const r = Math.floor(Y / 2.7), u = X + (r & 1) * 2; return Y / 2.7 - r < 0.3 || ((u % 4) + 4) % 4 < 0.8 ? -0.13 : 0.03; };
// fields: rows 4 units apart (furrows darker); the FLAG.rowsY bit turns them along y
const rowsAt = (g, f, X, Y) => { const u = f & FLAG.rowsY ? X : Y, r = ((u % 4) + 4) % 4; return g === GROUND.plough ? (r < 1.5 ? -0.22 : 0.04) : (r < 1 ? -0.16 : 0.05); };
const SHIFT = 1.2;                          // flat ground sits mid-ramp, so slopes have room both ways
export const SKIRT = 2;                     // map edge: earth sides go this many levels below 0

export const BARE = 3;                      // the 'level' of a full-size image without the buildings that have finer sprites (render/buildings.js)
export const WORKS2 = 4, WORKS4 = 5;        // and of what carries the track at 2 and 4 pixels a unit, left out of it too (render/structures.js)
export const ABOVE = 72, SIDE = 12;         // px a chunk image reaches above its land (buildings) and to the sides
const ABOVE_TREES = 40;                     // above its land when no building stands on it
export const IN_SHADE = 0xfe;                // the alpha of a field's pixel in shadow; nobody can see it
const POOL = { f: 0, steep: 0, bank: 0, tx: 0, ty: 0, sh: 0, shore: null, ts: 0, mixed: 0, lit: null };      // water that comes over its tile's edge
const NONE = POOL.shore = Object.assign([false, false, false, false], { any: false }), SURF = 0.16, FLAT = Math.fround(0.3 + 0.8 * LG[2]);      // no shore about; how near its border a lake breaks into foam; the light on level land
const SHADE = 0.4;                          // how much direct light is left in shadow

/** Screen bounds of a chunk, aligned to 4 px so the half/quarter images line up. */
function bounds(d) {
  const { x0, y0, n, heights } = d;
  let lo = 255, hi = 0;
  for (const h of heights) { if (h < lo) lo = h; if (h > hi) hi = h; }
  hi = Math.max(hi, trackTop(d.track));
  const X0 = x0 * TILE, Y0 = y0 * TILE, S = n * TILE;
  const sx0 = X0 - (Y0 + S), sx1 = X0 + S - Y0;
  const sy0 = (X0 + Y0) / 2 - hi * LEVEL_Z - (d.objs?.length && !d.bare ? ABOVE : ABOVE_TREES), sy1 = (X0 + Y0 + 2 * S) / 2 + SKIRT * LEVEL_Z;
  const bx = Math.floor((sx0 - SIDE) / 4) * 4, by = Math.floor(sy0 / 4) * 4;
  return { x: bx, y: by, w: Math.ceil((sx1 + SIDE - bx) / 4) * 4, h: Math.ceil((sy1 - by) / 4) * 4 };
}

/**
 * Render chunk data (TileMap.chunkData / areaData) ->
 * { x, y, w, h, col: Uint32Array, dep: Float32Array, wat: Uint8Array (water codes), water: bool }.
 * levels: which sizes will be made of it (downsample). Without the full size (0) among them, only the
 * pixels those sizes keep are shaded, most of the work; the others get their depth only.
 */
export function renderChunk(d, levels = [0]) {
  const b = bounds(d), { w, h } = b, ramps = d.bare || d.season === undefined ? RAMPS : { ...RAMPS, [GROUND.grass]: grassAt(d.season) };      // (a bare image keeps its summer colours: render/fineland.js gives it those of the season)
  const col = new Uint32Array(w * h), dep = new Float32Array(w * h).fill(-Infinity), wat = new Uint8Array(w * h);
  const { x0, y0, n, heights, ground } = d, vn = n + 1;
  const SF = d.mh && !d.sunless ? shadowField(d) : null;        // shadow height per corner
  let water = false; const cover = coverAt(d.season), ice = iceAt(d.season);
  const own = levels.includes(0) ? null : new Uint16Array(w * h), shaders = [null];      // pixel -> the triangle that is to shade it
  const land = landBlend(d), LC = land.corner;
  const patch = smoothAt(29, 15), clump = smoothAt(7, 4), ripple = smoothAt(40, 3);   // texture noise
  // trees, rocks and buildings, with their shadows on a 1-unit ground grid
  const P = props(d), underTree = P.under, fallen = P.litter, tshTile = P.tshTile;
  // corner point: screen x, y, depth, world X, Y, Z, and how deep it lies in shadow (levels)
  const pt = (i, j, lvl) => {
    const X = (x0 + i) * TILE, Y = (y0 + j) * TILE, Z = lvl * LEVEL_Z;
    return [X - Y, (X + Y) / 2 - Z, X + Y + Z, X, Y, Z, SF ? SF[j * vn + i] - lvl : -1];
  };

  const waterAt = (t, rim, u0, v0, X, Y, Z, px, py, shade) => { water = true; return (rim < SURF && !(t.f & FLAG.river) ? foamAt(X, Y) : waterKind(t, X / TILE - u0, Y / TILE - v0, X, Y, Z, px, py)) | ((shade < 5 ? shade : 5) << 3); };
  // the ground of another tile that comes over this one's edge: its ramp, or null
  let other = 0, rimNow = 1;
  const overAt = (X, Y, i, j, level, sides, g) => { const p = land.pick(X, Y, i, j, level, sides); rimNow = p.rim; if (p.g === g) return false; other = p.g; if (other === GROUND.water) { POOL.f = flagsAt(p.i, p.j); POOL.tx = x0 + i; POOL.ty = y0 + j; } return true; };

  // tile: { f flags, steep, shore[4], tx, ty } for land and water tiles; null for the map-edge sides
  function tri(A, B, Cc, g, flat, tile) {
    // flat-shade from the world normal
    const ux = B[3] - A[3], uy = B[4] - A[4], uz = B[5] - A[5], vx = Cc[3] - A[3], vy = Cc[4] - A[4], vz = Cc[5] - A[5];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (nz < 0 || (nz === 0 && nx + ny < 0)) { nx = -nx; ny = -ny; nz = -nz; }
    const li0 = 0.3 + 0.8 * Math.max(0, nx * LG[0] + ny * LG[1] + nz * LG[2]);
    const steepFace = nz < 0.8, isWater = g === GROUND.water && tile;
    // screen triangle, counter-clockwise in screen space (y down)
    let [ax, ay, ad] = A, [bx2, by2, bd] = B, [cx, cy, cd] = Cc, qa = A[6], qb = B[6], qc = Cc[6];
    let area = (bx2 - ax) * (cy - ay) - (by2 - ay) * (cx - ax);
    if (area === 0) return;
    if (area < 0) { [bx2, by2, bd, cx, cy, cd, qb, qc] = [cx, cy, cd, bx2, by2, bd, qc, qb]; area = -area; }
    const stone = !d.bare && tile && steepFace && faced(g, tile.steep, tile.bank), r = ramps[g], tex = TEX[g], alongX = Math.abs(nx) < Math.abs(ny);
    const minX = Math.max(b.x, Math.floor(Math.min(ax, bx2, cx))), maxX = Math.min(b.x + w - 1, Math.ceil(Math.max(ax, bx2, cx)));
    const minY = Math.max(b.y, Math.floor(Math.min(ay, by2, cy))), maxY = Math.min(b.y + h - 1, Math.ceil(Math.max(ay, by2, cy)));
    // top-left rule: an edge owns its pixels if it is a top or left edge
    const owns = (ex, ey) => (ey < 0 || (ey === 0 && ex > 0));
    const e0 = owns(cx - bx2, cy - by2), e1 = owns(ax - cx, ay - cy), e2 = owns(bx2 - ax, by2 - ay);
    // edge functions w = a*Px + b*Py + c (exact: all coordinates are multiples of 0.5)
    const a0 = by2 - cy, b0 = cx - bx2, c0 = -(a0 * bx2 + b0 * by2);
    const a1 = cy - ay, b1 = ax - cx, c1 = -(a1 * cx + b1 * cy);
    const a2 = ay - by2, b2 = bx2 - ax, c2 = -(a2 * ax + b2 * ay);
    // depth is linear in the pixel centre: D = dA*Px + dB*Py + dC
    const dA = (a0 * ad + a1 * bd + a2 * cd) / area, dB = (b0 * ad + b1 * bd + b2 * cd) / area;
    const dC = (c0 * ad + c1 * bd + c2 * cd) / area;
    // shadow depth (levels below the shadow height) is linear across the triangle too
    const qA = (a0 * qa + a1 * qb + a2 * qc) / area, qB = (b0 * qa + b1 * qb + b2 * qc) / area, qC = (c0 * qa + c1 * qb + c2 * qc) / area;
    const shadeAll = tile && tile.sh === 1, shadePix = tile && tile.sh === 2, treeSh = tile && tile.ts, mixed = tile && !stone && !(isWater && tile.steep > 1) ? tile.mixed : 0, level = tile && !tile.steep;
    const bend = tile && tile.lit && !stone ? (steepFace ? 0.45 : 1) : 0, L = tile && tile.lit;
    const field = (g === GROUND.wheat || g === GROUND.plough) && tile ? tile.f : -1;
    const base = flat !== undefined ? flat : li0, rl = r.length, u0 = tile ? tile.tx : 0, v0 = tile ? tile.ty : 0;
    // the colour of pixel k at (px, py), depth D
    const shadeAt = (k, px, py, D) => {
      const Px = px + 0.5, Py = py + 0.5;
      // the world point under this pixel
      const Z = (D - 2 * Py) / 3, X = (D - Z + Px) / 2, Y = (D - Z - Px) / 2;
      let li = base, dark = false, gg = g, rr = r, tt = tex, wt = tile, rim = 1;
      if (bend) { const u = X / TILE - u0, v = Y / TILE - v0; li += ((L[0] * (1 - u) + L[1] * u) * (1 - v) + (L[3] * (1 - u) + L[2] * u) * v - li) * bend; }
      const q = shadeAll ? FULL : shadePix ? qA * Px + qB * Py + qC : 0, down = treeSh && underTree(X, Y) ? 1 : q <= FAINT ? 0 : q >= FULL ? 1 : (q - FAINT) / (FULL - FAINT);
      if (down) { li = 0.3 + (li - 0.3) * (1 - (1 - SHADE) * down); dark = down > 0.5; }
      if (stone) { col[k] = stoneAt(WALL, base * 0.75 + 0.3 + masonry(alongX ? X : Y, Z), dark); wat[k] = 0; return; }
      if (mixed) {
        if (overAt(X, Y, u0 - x0, v0 - y0, level, mixed, g)) { gg = other; rr = ramps[gg]; tt = TEX[gg]; if (gg === GROUND.water) wt = POOL; } rim = rimNow;
      }
      if (fallen && gg === GROUND.grass && !steepFace && fallen(X, Y)) { gg = LITTER; rr = LITTER_RAMP; tt = 0.22; }
      let wet = gg === GROUND.water && tile, frost = false; const plain = li;
      if (wet && ice && (wt.f & FLAG.lake)) { const w = drift(X + 600, Y + 200); if (0.1 + 0.45 * Math.min(1, rim * 1.4) + 0.42 * w < ice) { wet = false; frost = true; gg = ICE_GROUND; rr = ICE; tt = 0.03; const c = drift(X * 0.7 + 40, Y * 0.7); li += (w - 0.5) * 0.3 + (Math.abs(c - 0.5) < 0.012 ? 0.2 : 0); } }
      if (cover && tile && !wet && gg !== GROUND.snow) {
        const worn = frost ? 0.55 : (TRODDEN[gg] || 0) + (nz < 0.78 ? (0.78 - nz) * 1.1 : 0), deep = depthAt(cover, X - Z * 0.6, Y - Z * 0.6, Z, worn);
        if (deep > 0) { frost = true; gg = GROUND.snow; rr = SNOW; tt = 0.04; li = plain + (rough(X * 0.7 + 300, Y * 0.7) - 0.5) * 0.16 - (deep < 0.05 ? 0.13 : 0); }      // its rim is thin
      }
      const rock = (gg === GROUND.rock || gg === GROUND.earth) && steepFace;
      if (gg === GROUND.grass || gg === LITTER) li += (patch(px, py) - 0.5) * 0.22 + (clump(px, py) - 0.5) * 0.08;
      else if (wet) li += (ripple(px, py) - 0.5) * 0.16;
      else if (rock) li += strata(X, Y, Z);
      const pure = (li - 0.28) / 0.86 * rl - SHIFT;      // without its texture: for the closer zooms, which have a finer one (render/fineland.js)
      li += (hash(px >> 1, py) - 0.5) * tt;            // clumps of 2x1 px
      if (g === GROUND.street) li += frost ? 0 : settsAt(X, Y);
      else if (field >= 0) li += rowsAt(g, field, X, Y) * (frost ? 0.5 : 1);
      let shade = Math.floor((li - 0.28) / 0.86 * rl - SHIFT + (wet ? 0 : (bay(px, py) - 0.5) * 0.5));
      shade = shade < 0 ? 0 : shade >= rl ? rl - 1 : shade;
      col[k] = dark && field >= 0 ? (rr[shade] & 0xffffff | IN_SHADE << 24) >>> 0 : rr[shade];      // marked, for what grows there (render/farms/patch.js)
      if (wet) wat[k] = waterAt(wt, rim, u0, v0, X, Y, Z, px, py, shade);
      else wat[k] = 1 + Math.round(Math.max(0, Math.min(5.9, pure)) * 10);
    };
    const id = shaders.length;
    if (own) shaders.push((k, px, py) => { const D = dA * (px + 0.5) + dB * (py + 0.5) + dC; if (Math.fround(D) === dep[k]) shadeAt(k, px, py, D); });      // else track lies over it now
    for (let py = minY; py <= maxY; py++) {
      const Py = py + 0.5;
      // the span of this row inside all three edges (rounded outwards; the exact test follows)
      let lo = minX, hi = maxX;
      const s0 = b0 * Py + c0, s1 = b1 * Py + c1, s2 = b2 * Py + c2;
      if (a0 > 0) lo = Math.max(lo, Math.floor(-s0 / a0 - 0.5) - 1); else if (a0 < 0) hi = Math.min(hi, Math.ceil(-s0 / a0 - 0.5) + 1); else if (s0 < 0) continue;
      if (a1 > 0) lo = Math.max(lo, Math.floor(-s1 / a1 - 0.5) - 1); else if (a1 < 0) hi = Math.min(hi, Math.ceil(-s1 / a1 - 0.5) + 1); else if (s1 < 0) continue;
      if (a2 > 0) lo = Math.max(lo, Math.floor(-s2 / a2 - 0.5) - 1); else if (a2 < 0) hi = Math.min(hi, Math.ceil(-s2 / a2 - 0.5) + 1); else if (s2 < 0) continue;
      const row = (py - b.y) * w - b.x;
      for (let px = lo; px <= hi; px++) {
        const Px = px + 0.5;
        const w0 = a0 * Px + s0, w1 = a1 * Px + s1, w2 = a2 * Px + s2;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        if ((w0 === 0 && !e0) || (w1 === 0 && !e1) || (w2 === 0 && !e2)) continue;
        const D = dA * Px + dB * Py + dC, k = row + px;
        if (D <= dep[k]) continue;
        dep[k] = D;
        if (own) own[k] = id; else shadeAt(k, px, py, D);
      }
    }
  }


  // the trees, rocks and building pixels on this chunk's own tiles (darker where the land shades
  // them); drawn first, so the ground they hide fails the depth test before it is shaded
  drawProps(d, P, b, col, dep, wat, SF);

  // flags and neighbours from the margin data (when present)
  const M = d.M || 0, an = n + 2 * M;
  const flagsAt = (i, j) => (d.mf ? d.mf[(j + M) * an + i + M] : 0);
  const wet = (i, j) => (d.mg ? d.mg[(j + M) * an + i + M] === GROUND.water : true);

  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const hN = heights[j * vn + i], hE = heights[j * vn + i + 1], hS = heights[(j + 1) * vn + i + 1], hW = heights[(j + 1) * vn + i];
    const N = pt(i, j, hN), E = pt(i + 1, j, hE), S = pt(i + 1, j + 1, hS), Wc = pt(i, j + 1, hW);
    const g = ground[j * n + i];
    const lo = Math.min(hN, hE, hS, hW), hi = Math.max(hN, hE, hS, hW);
    // shadow per tile: 0 lit, 1 all in shadow, 2 decide per pixel
    let sh = 0;
    if (SF) {
      const s0 = SF[j * vn + i], s1 = SF[j * vn + i + 1], s2 = SF[(j + 1) * vn + i + 1], s3 = SF[(j + 1) * vn + i];
      const sLo = Math.min(s0, s1, s2, s3) - FULL, sHi = Math.max(s0, s1, s2, s3) - FAINT;
      sh = lo >= sHi ? 0 : hi < sLo ? 1 : 2;
    }
    let shore = null;
    if (g === GROUND.water) { const dry = (a, b) => !wet(a, b) && !(land.pick && land.wild(a, b)); shore = [dry(i, j - 1), dry(i + 1, j), dry(i, j + 1), dry(i - 1, j)];      // (a shore of the land's own runs where landblend.js says)
      shore.any = shore.includes(true); }
    const bank = g === GROUND.earth && hi - lo > 1 && (wet(i, j - 1) || wet(i + 1, j) || wet(i, j + 1) || wet(i - 1, j));
    const tile = { f: flagsAt(i, j), steep: hi - lo, bank, tx: x0 + i, ty: y0 + j, sh, shore, ts: tshTile[j * n + i], mixed: land.mixed(i, j), lit: null };
    if (LC && hi > lo - 1) { const a = LC[j * vn + i], b = LC[j * vn + i + 1], c = LC[(j + 1) * vn + i + 1], e = LC[(j + 1) * vn + i]; if (a !== FLAT || b !== FLAT || c !== FLAT || e !== FLAT) tile.lit = [a, b, c, e]; }
    // split along N-S when that diagonal is level and E-W is not; otherwise along E-W
    if (hN === hS && hE !== hW) { tri(N, E, S, g, undefined, tile); tri(N, S, Wc, g, undefined, tile); }
    else { tri(N, E, Wc, g, undefined, tile); tri(E, S, Wc, g, undefined, tile); }
    // earth sides at the map's south-east edges (the visible ones)
    if (d.edgeE && i === n - 1) {
      const Eb = pt(i + 1, j, -SKIRT), Sb = pt(i + 1, j + 1, -SKIRT);
      tri(E, S, Sb, GROUND.earth, 0.42); tri(E, Sb, Eb, GROUND.earth, 0.42);
    }
    if (d.edgeS && j === n - 1) {
      const Sb = pt(i + 1, j + 1, -SKIRT), Wb = pt(i, j + 1, -SKIRT);
      tri(S, Wc, Wb, GROUND.earth, 0.62); tri(S, Wb, Sb, GROUND.earth, 0.62);
    }
  }
  // track on top of the land (its ballast bed stands proud; the shoulders sink into the ground)
  if (d.track) drawTrack(d, b, col, dep, wat, shadeOf(d, SF, P));
  if (own) for (const level of levels) {
    const f = 1 << level;
    for (let y = 0; y < h; y += f) for (let x = 0; x < w; x += f) {
      const k = nearest(dep, w, x, y, f);
      if (k >= 0 && own[k]) { shaders[own[k]](k, b.x + k % w, b.y + Math.floor(k / w)); own[k] = 0; }
    }
  }
  const out = crop({ x: b.x, y: b.y, w, h, col, dep, wat, water });
  out.plants = Float32Array.from(P.plants);        // what grows there, for its finer sprites (render/greenery.js)
  // which of the buildings left out of a bare image lie in the land's shadow
  if (d.bare) out.shade = (d.objs || []).flatMap(o => thingsOf(o, (ex, ey, r) => edgeHeight(d, ex, ey, r))).filter(({ X, Y, Z }) => { const u = X / TILE - x0, v = Y / TILE - y0; return SF && u >= 0 && v >= 0 && u < n && v < n && shadowAt(SF, n, u, v) - Z / LEVEL_Z > SHADOW_EPS; }).map(t => `${t.kind},${t.X},${t.Y}`);
  return out;
}

/** Does a point lie in the shadow of the land, a building, a tree or a bridge? (X, Y, Z) -> bool. */
function shadeOf({ n, x0, y0 }, SF, P) {
  const at = v => Math.min(n - 1, Math.max(0, v));
  return (X, Y, Z) => (SF && shadowAt(SF, n, X / TILE - x0, Y / TILE - y0) - Z / LEVEL_Z > SHADOW_EPS) || (P.tshTile[at(Math.floor(Y / TILE) - y0) * n + at(Math.floor(X / TILE) - x0)] === 1 && P.under(X, Y, Z));
}

/** What a chunk's bare image leaves out of the track, S pixels a unit: { pieces: loose squares (render/structures.js), S }. */
export function renderStructures(d, S) {
  let f = null; const shade = (X, Y, Z) => { f ||= shadeOf(d, d.mh && !d.sunless ? shadowField(d) : null, props(d)); return f(X, Y, Z); };
  return { S, pieces: structures(d, S, shade, coverAt(d.season)) };
}

/** Where each row's pixels are: rows[2y] = first x, rows[2y + 1] = last x + 1 (0, 0 if none). */
function spans(w, h, dep) {
  const rows = new Int16Array(2 * h);
  for (let y = 0; y < h; y++) {
    const r = y * w;
    let a = 0, b = w;
    while (a < w && dep[r + a] === -Infinity) a++;
    while (b > a && dep[r + b - 1] === -Infinity) b--;
    if (a < b) { rows[2 * y] = a; rows[2 * y + 1] = b; }
  }
  return rows;
}

/** Cut away empty rows and columns (most of a chunk's box is empty), keeping 4 px alignment,
 *  and note each row's span so the compositor can skip the empty corners of the diamond. */
function crop(im) {
  const out = cropBox(im);
  out.rows = spans(out.w, out.h, out.dep);
  return out;
}

function cropBox(im) {
  const { w, h, dep } = im;
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) {
    const r = y * w;
    for (let x = 0; x < w; x++) if (dep[r + x] !== -Infinity) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  }
  if (x1 < 0) return { ...im, w: 4, h: 4, col: new Uint32Array(16), dep: new Float32Array(16).fill(-Infinity), wat: new Uint8Array(16) };
  x0 &= ~3; y0 &= ~3; x1 = Math.min(w, (x1 + 4) & ~3); y1 = Math.min(h, (y1 + 4) & ~3);
  if (x0 === 0 && y0 === 0 && x1 === w && y1 === h) return im;
  const cw = x1 - x0, ch = y1 - y0, col = new Uint32Array(cw * ch), dp = new Float32Array(cw * ch), wat = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    const a = (y0 + y) * w + x0, b = y * cw;
    col.set(im.col.subarray(a, a + cw), b); dp.set(dep.subarray(a, a + cw), b); wat.set(im.wat.subarray(a, a + cw), b);
  }
  return { x: im.x + x0, y: im.y + y0, w: cw, h: ch, col, dep: dp, wat, water: im.water };
}

/** The nearest pixel of the f x f block at (x, y), or -1 if it is empty. */
function nearest(dep, w, x, y, f) {
  let bd = -Infinity, bk = -1;
  for (let j = 0; j < f; j++) for (let i = 0, k = (y + j) * w + x; i < f; i++, k++) if (dep[k] > bd) { bd = dep[k]; bk = k; }
  return bk;
}

/** Half (level 1) or quarter (level 2) size copy: of each f x f block keep the nearest pixel. */
export function downsample(img, level) {
  const f = 1 << level, w = img.w / f, h = img.h / f;
  const col = new Uint32Array(w * h), dep = new Float32Array(w * h).fill(-Infinity), wat = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const bk = nearest(img.dep, img.w, x * f, y * f, f);
    if (bk >= 0) { col[y * w + x] = img.col[bk]; wat[y * w + x] = img.wat ? img.wat[bk] : 0; dep[y * w + x] = img.dep[bk]; }
  }
  return { x: img.x / f, y: img.y / f, w, h, col, dep, wat, water: !!img.water, rows: spans(w, h, dep) };
}
