// Track geometry on the tile grid (PLAN §4.1). A tile holds up to six pieces, one bit each:
// two along the axes through the middle, and four diagonal halves that each cut off one corner.
// Every piece runs between the midpoints of two tile sides, so pieces meet only at side
// midpoints ("points"). Sides: 0 = +x, 1 = +y, 2 = -x, 3 = -y. Headings: 0..7, k * 45 degrees
// from +x towards +y (0 = +x, 2 = +y, 1 = between them). Pure data and maths, shared with render/.

export const BIT = { X: 1, Y: 2, N: 4, E: 8, S: 16, W: 32 };
export const PIECES = [            // bit index -> the two sides it joins, its name, its length (tiles)
  { bit: 1, sides: [2, 0], name: 'X', len: 1 },
  { bit: 2, sides: [3, 1], name: 'Y', len: 1 },
  { bit: 4, sides: [2, 3], name: 'N', len: Math.SQRT1_2 },
  { bit: 8, sides: [3, 0], name: 'E', len: Math.SQRT1_2 },
  { bit: 16, sides: [0, 1], name: 'S', len: Math.SQRT1_2 },
  { bit: 32, sides: [1, 2], name: 'W', len: Math.SQRT1_2 },
];
export const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
export const MID = [[1, 0.5], [0.5, 1], [0, 0.5], [0.5, 0]];   // side midpoints in the tile (tiles)
export const opposite = s => (s + 2) & 3;
export const isAxis = p => p < 2;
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
export function piecesOf(bits) { const out = []; for (let p = 0; p < 6; p++) if (bits & (1 << p)) out.push(p); return out; }

/**
 * The ends meeting at the midpoint of side s of tile (x, y): [{ x, y, p, s, h }], where h is the
 * heading when leaving the piece through that point. bitsAt(x, y) gives a tile's bits (0 off the map).
 */
export function endsAt(bitsAt, x, y, s) {
  const out = [], nx = x + DX[s], ny = y + DY[s], o = opposite(s);
  for (const p of piecesOf(bitsAt(x, y))) if (PIECES[p].sides.includes(s)) out.push({ x, y, p, s, h: headingOut(p, s) });
  for (const p of piecesOf(bitsAt(nx, ny))) if (PIECES[p].sides.includes(o)) out.push({ x: nx, y: ny, p, s: o, h: headingOut(p, o) });
  return out;
}

/**
 * Which ends a train can pass between at one point: pairs of ends from the two tiles whose
 * headings differ by at most 45 degrees. Where two lines cross straight over (two ends each
 * side, both straight pairs present) only the straight pairs count: a diamond, not two switches.
 * Returns partners[i] = indices of the ends that end i continues into.
 */
export function partnersAt(ends) {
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
