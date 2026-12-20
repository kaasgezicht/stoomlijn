// Track geometry on the tile grid (PLAN §4.1). A tile holds up to six pieces, one bit each:
// two along the axes through the middle, and four diagonal halves that each cut off one corner.
// Every piece runs between the midpoints of two tile sides, so pieces meet only at side
// midpoints ("points"). Sides: 0 = +x, 1 = +y, 2 = -x, 3 = -y. Headings: 0..7, k * 45 degrees
// from +x towards +y (0 = +x, 2 = +y, 1 = between them). Pure data and maths, shared with render/.
// A tile has two layers of pieces: 0 on the ground, 1 for bridges and tunnels (spans, PLAN §15).
// Pieces 6..11 are pieces 0..5 on layer 1 (bits 64..2048). Ends meet only at the same height.

export const BIT = { X: 1, Y: 2, N: 4, E: 8, S: 16, W: 32 };
const BASE = [                     // the two sides a piece joins, its name, its length (tiles)
  { sides: [2, 0], name: 'X', len: 1 },
  { sides: [3, 1], name: 'Y', len: 1 },
  { sides: [2, 3], name: 'N', len: Math.SQRT1_2 },
  { sides: [3, 0], name: 'E', len: Math.SQRT1_2 },
  { sides: [0, 1], name: 'S', len: Math.SQRT1_2 },
  { sides: [1, 2], name: 'W', len: Math.SQRT1_2 },
];
export const LAYER = 6;            // piece index of the first layer-1 piece
/** bit index -> { bit, sides, name, len, layer }: 0..5 on the ground, 6..11 on layer 1 (spans). */
export const PIECES = [0, 1].flatMap(l => BASE.map((b, i) => ({ ...b, bit: 1 << (l * LAYER + i), name: b.name + (l ? '^' : ''), layer: l })));
export const LAYER0 = 63, LAYER1 = 63 << LAYER;  // bit masks of the two layers
export const layerOf = p => (p >= LAYER ? 1 : 0);
export const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
export const MID = [[1, 0.5], [0.5, 1], [0, 0.5], [0.5, 0]];   // side midpoints in the tile (tiles)
export const opposite = s => (s + 2) & 3;
export const isAxis = p => p % LAYER < 2;
export const HEAD = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map(([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; });

/** The other side of piece p from side s. */
export const otherSide = (p, s) => (PIECES[p].sides[0] === s ? PIECES[p].sides[1] : PIECES[p].sides[0]);

/** Heading (0..7) of travel along piece p when leaving through side s. */
export function headingOut(p, s) {
  const a = MID[otherSide(p, s)], b = MID[s], dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]);
  return HEAD.findIndex(([x, y]) => Math.sign(x) === dx && Math.sign(y) === dy);
}

/** Turn between two headings in eighths, -4..3 (positive = clockwise on the map: +x towards +y). */
export const turn = (a, b) => ((b - a + 12) % 8) - 4;

/** Pieces (bit indices) in a bit mask. */
export function piecesOf(bits) { const out = []; for (let p = 0; p < 12; p++) if (bits & (1 << p)) out.push(p); return out; }

/**
 * The ends meeting at the midpoint of side s of tile (x, y): [{ x, y, p, s, h, z }], where h is the
 * heading when leaving the piece through that point. bitsAt(x, y) gives a tile's bits (0 off the map);
 * zAt(x, y, s, layer), optional, the track height there (ends at different heights never meet).
 */
export function endsAt(bitsAt, x, y, s, zAt = null) {
  const out = [], nx = x + DX[s], ny = y + DY[s], o = opposite(s);
  const z = (x, y, s, p) => (zAt ? zAt(x, y, s, PIECES[p].layer) : 0);
  for (const p of piecesOf(bitsAt(x, y))) if (PIECES[p].sides.includes(s)) out.push({ x, y, p, s, h: headingOut(p, s), z: z(x, y, s, p) });
  for (const p of piecesOf(bitsAt(nx, ny))) if (PIECES[p].sides.includes(o)) out.push({ x: nx, y: ny, p, s: o, h: headingOut(p, o), z: z(nx, ny, o, p) });
  return out;
}

/**
 * Which ends a train can pass between at one point: pairs of ends from the two tiles whose
 * headings differ by at most 45 degrees. Where two lines cross straight over (two ends each
 * side, both straight pairs present) only the straight pairs count: a diamond, not two switches.
 * Ends at different heights (a bridge over a line) are separate: each height is its own point.
 * Returns partners[i] = indices of the ends that end i continues into.
 */
export function partnersAt(ends) {
  const zs = new Set(ends.map(e => e.z));
  if (zs.size < 2) return partnersSameZ(ends);
  const partners = ends.map(() => []);
  for (const z of zs) {
    const idx = ends.map((e, i) => (e.z === z ? i : -1)).filter(i => i >= 0);
    partnersSameZ(idx.map(i => ends[i])).forEach((ps, k) => { partners[idx[k]] = ps.map(j => idx[j]); });
  }
  return partners;
}

function partnersSameZ(ends) {
  const n = ends.length, partners = ends.map(() => []);
  const same = (a, b) => ends[a].x === ends[b].x && ends[a].y === ends[b].y;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i === j || same(i, j)) continue;
    // leaving i at heading h_i, the train enters j's piece going opposite to j's leaving heading
    if (Math.abs(turn(ends[i].h, (ends[j].h + 4) % 8)) <= 1) partners[i].push(j);
  }
  if (n === 4) {
    const straight = partners.map((ps, i) => ps.filter(j => turn(ends[i].h, (ends[j].h + 4) % 8) === 0));
    if (straight.every(ps => ps.length === 1)) return straight;
  }
  return partners;
}

/** Canonical id of the point at side s of tile (x, y) on a map w wide: each point has one id. */
export function pointId(w, x, y, s) {
  if (s === 2) { x -= 1; s = 0; } else if (s === 3) { y -= 1; s = 1; }
  return (y * w + x) * 2 + s;
}

/** Point id -> [x, y] in tiles (the side midpoint). */
export function pointPos(w, id) {
  const s = id & 1, t = id >> 1, x = t % w, y = (t - x) / w;
  return s ? [x + 0.5, y + 1] : [x + 1, y + 0.5];
}
