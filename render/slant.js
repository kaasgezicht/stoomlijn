// A passenger station on track that slants over the grid (PLAN §129): the platform, its roof and fence piece by piece (models/stations/slant.js), its furniture and
// building in lengths of 16 units from its middle. put as in stations.js.
import { TILE } from '../sim/map.js';
import { frameOf, partAngle } from '../sim/rail/lie.js';
import { servedLevel } from '../sim/rail/stationnames.js';
import { buildingParts } from '../sim/rail/stations.js';
import { landAt } from './ghost.js';
import { boardOf } from '../models/stations/index.js';
import { FLOOR } from '../models/stations/base.js';

const FRONT = 8, OPEN = [[['lamp', -5], ['bench', 1]], [['tubs', 0]], [['lamp', -5], ['luggage', 2]], [['bench', 0]]], ROOFED = [[['bench', 0]], [['luggage', 0]], [['bench', 0]], [['tubs', 0]]];
/** The building of station s: { u0, n (lengths of 16 units), side }, from its site in pieces; or null. */
export function houseOf(s, P = frameOf(s).P) { if (!s.site) return null; const n = Math.max(1, Math.floor(s.site.n * P / TILE + 0.05)); return { u0: (s.site.a + s.site.n / 2) * P - n * TILE / 2, n, side: s.site.side }; }

export function slantSprites(world, s, put) {
  const { A, P, L, at } = frameOf(s), Z = world.stations.railZ(s) * 2, side = s.side, th = partAngle(s.axis, side), run = Math.cos(th) * A[0] + Math.sin(th) * A[1] > 0 ? 1 : -1;      // run: which way the parts' +x goes along the station
  const add = (part, u, v = 0, z = Z, low = false) => { const [X, Y] = at(u, v); put({ name: part.includes(':') ? part : `station.${part}`, th, X, Y, Z: z, low }); };
  const third = s.cls === 'halt' ? 0 : Math.floor(s.len / 3), lo = third, hi = s.cls === 'halt' ? 0 : s.len - third, house = houseOf(s, P), at16 = Math.floor(L / TILE + 0.05), u0 = L / 2 - at16 * TILE / 2;
  const walled = u => house && u > house.u0 && u < house.u0 + house.n * TILE, roofed = u => u >= lo * P && u < hi * P;
  for (let i = 0; i < s.len; i++) {
    const u = (i + 0.5) * P; add('slant.platform', u, 0, Z, true); if (roofed(u)) add('slant.roof', u); else if (!walled(u)) add('slant.fence', u, 0, Z + FLOOR);
  }
  for (const e of [-1, 1]) { const k = e * run > 0 ? 'R' : 'L'; add(`cap${k}`, e < 0 ? 8 : L - 8, 0, Z, true); if (hi > lo) add(`roofCap${k}`, e < 0 ? lo * P + 8 : hi * P - 8); }
  let sign = -1; for (let j = 0; j < at16 && sign < 0; j++) if (!roofed(u0 + (j + 0.5) * TILE)) sign = j;
  for (let j = 0; j < at16; j++) {
    const u = u0 + (j + 0.5) * TILE, wall = walled(u); if (j === sign) { add(boardOf(s.name), u, 0, Z + FLOOR); continue; }
    if (roofed(u) && j === at16 >> 1) add('clock', u, 6.6 * side, Z + FLOOR);
    for (const [part, dx] of (roofed(u) ? ROOFED : OPEN)[j & 3]) if (!wall || part !== 'tubs') add(part, u + dx * run, 0, Z + FLOOR);
  }
  if (!house) return;
  const parts = buildingParts(s.cls, house.n), grown = s.cls === 'station' ? ['', 'village.', 'town.'][Math.min(2, servedLevel(world, s))] : '', v = (FRONT + TILE / 2) * house.side;      // it follows its village (§36)
  const zs = parts.map((_, i) => { const [X, Y] = at(house.u0 + (i + 0.5) * TILE, v), land = landAt(world.map, X, Y), up = Z - land; return up <= 0 || up >= 8 ? land : Z; }), z = zs.length ? Math.max(...zs) : Z;
  parts.forEach((own, i) => { const k = run > 0 ? own : own === 'endL' ? 'endR' : own === 'endR' ? 'endL' : own; add(k === 'house' || k === 'shelter' ? k : grown + k, house.u0 + (i + 0.5) * TILE, v, z); });
}
