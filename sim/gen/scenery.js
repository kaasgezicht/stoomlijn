// Scenery that belongs to the land, not to the railway: farms around the villages (a
// farmhouse and barn, fields in rows, a fenced pasture for sheep, sometimes a duck pond),
// duck spots on lakes near villages, and rocks scattered over rough and high ground.
import { GROUND, FLAG } from '../map.js';
import { hash2 } from '../noise.js';
import { cornerRange, isTaken, inMap, claim, flatten } from './siteutil.js';

const FW = 9, FH = 8;                          // a farm's rectangle in tiles

/** Farms near each village (1-3). Returns the number placed. */
export function placeFarms(m, sv, rng, objects, sites) {
  let n = 0;
  for (const v of sites.villages) {
    const want = 1 + rng.int(3);
    let got = 0;
    for (let tries = 0; tries < 40 && got < want; tries++) {
      const a = rng.next() * Math.PI * 2, r = 12 + rng.next() * 12;
      const x = Math.round(v.cx + Math.cos(a) * r - FW / 2), y = Math.round(v.cy + Math.sin(a) * r - FH / 2);
      if (!inMap(sv, x, y, FW, FH, 4) || isTaken(sv, x, y, FW, FH, 1) || sv.bad(x, y, FW, FH) > 6) continue;
      const [lo, hi] = cornerRange(m, x, y, FW, FH);
      if (hi - lo > 3) continue;
      layFarm(m, sv, rng, x, y, v.id, objects, sites);
      got++; n++;
    }
  }
  return n;
}

function layFarm(m, sv, rng, x0, y0, village, objects, sites) {
  const W = m.w, id = sites.farms.length, site = `f${id}`;
  const ok = (x, y) => { const t = y * W + x; return !sv.taken[t] && !(m.flags[t] & FLAG.water) && sv.hi[t] - sv.lo[t] <= 1 && sv.lo[t] > 0; };
  const allOk = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!ok(x + i, y + j)) return false; return true; };
  // the yard (farmhouse + barn) in one corner, a pasture and fields in the others
  const fx = rng.chance(0.5), fy = rng.chance(0.5);
  const at = (lx, ly, w, h) => [x0 + (fx ? FW - lx - w : lx), y0 + (fy ? FH - ly - h : ly)];
  const [yx, yy] = at(0, 0, 3, 2);
  if (allOk(yx, yy, 3, 2)) {
    const L = Math.max(1, Math.round((sv.lo[yy * W + yx] + sv.hi[yy * W + yx]) / 2));
    flatten(m, sv, yx, yy, 3, 2, L);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) claim(m, sv, yx + i, yy + j, GROUND.lane, true);
    const rot = fx ? 2 : 0;
    objects.push({ id: objects.length, kind: 'farmhouse', x: yx + (fx ? 2 : 0), y: yy, w: 1, h: 1, rot, z: L, v: rng.int(3), site });
    objects.push({ id: objects.length, kind: 'barn', x: yx + (fx ? 0 : 1), y: yy + 1, w: 2, h: 1, rot: 0, z: L, v: rng.int(2), site });
  }
  const [px, py] = at(0, 3, 4, 4);                     // pasture with a fence and sheep
  if (allOk(px, py, 4, 4)) {
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) claim(m, sv, px + i, py + j);
    objects.push({ id: objects.length, kind: 'fence', x: px, y: py, w: 4, h: 4, rot: 0, z: 0, v: 0, site });
    sites.pastures.push([px, py, 4, 4]);
  }
  for (const [lx, ly, w, h] of [[4, 0, 5, 4], [5, 4, 4, 4]]) {      // fields in rows
    const [qx, qy] = at(lx, ly, w, h), crop = rng.chance(0.6) ? GROUND.wheat : GROUND.plough, rows = rng.chance(0.5);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (!ok(qx + i, qy + j)) continue;
      claim(m, sv, qx + i, qy + j, crop);
      if (rows) m.flags[(qy + j) * W + qx + i] |= FLAG.rowsY;
    }
  }
  const [dx, dy] = at(4, 5, 1, 2);                       // a duck pond between pasture and fields
  if (rng.chance(0.5) && allOk(dx, dy, 1, 2) && sv.lo[dy * W + dx] === sv.hi[dy * W + dx] && sv.lo[(dy + 1) * W + dx] === sv.hi[(dy + 1) * W + dx] && sv.lo[dy * W + dx] === sv.lo[(dy + 1) * W + dx]) {
    for (let j = 0; j < 2; j++) { claim(m, sv, dx, dy + j, GROUND.water); m.flags[(dy + j) * W + dx] |= FLAG.water | FLAG.lake; }
    sites.ponds.push([dx, dy, 1, 2]);
  }
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) sv.taken[(y0 + j) * W + x0 + i] = 1;
  sites.farms.push({ id, x: x0, y: y0, w: FW, h: FH, village });
}

/** Duck spots on lakes close to villages: the lake tile nearest the middle, if within 24 tiles. */
export function lakeDucks(m, sites) {
  for (const v of sites.villages) {
    let best = null, bd = 25;
    for (let y = v.cy - 24; y <= v.cy + 24; y += 2) for (let x = v.cx - 24; x <= v.cx + 24; x += 2) {
      if (!m.inside(x, y) || !m.inside(x + 1, y + 1)) continue;
      const lake = t => (m.flags[t] & FLAG.lake) !== 0;
      const t = y * m.w + x;
      if (!lake(t) || !lake(t + 1) || !lake(t + m.w) || !lake(t + m.w + 1)) continue;
      const d = Math.hypot(x - v.cx, y - v.cy);
      if (d < bd) { bd = d; best = [x, y, 2, 2]; }
    }
    if (best && !sites.ponds.some(p => p[0] === best[0] && p[1] === best[1])) sites.ponds.push(best);
  }
}

/** Rocks (count 1-2 in the tile flags) on rough and high ground, never on sites or with trees. */
export function placeRocks(m, s) {
  let tiles = 0;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const t = y * m.w + x, f = m.flags[t], g = m.ground[t];
    if (f & (FLAG.water | FLAG.site | FLAG.treeMask) || (g !== GROUND.grass && g !== GROUND.rock && g !== GROUND.snow)) continue;
    const [lo, hi] = m.tileRange(x, y);
    if (hi - lo >= 2 || lo === 0) continue;
    const p = g === GROUND.rock ? 0.08 : g === GROUND.snow ? 0.03 : lo >= 12 ? 0.02 : 0.004, r = hash2(s + 131, x, y);
    if (r >= p) continue;
    m.flags[t] |= (r < p * 0.3 ? 2 : 1) << FLAG.rockShift;
    tiles++;
  }
  return tiles;
}
