// The marks of villages and industries on a map: a stepped dot for a village, a shape and a colour of its own per kind
// of industry, so that colour-blind eyes can tell them apart too (PLAN §97). Shared by the map view (render/mapview.js),
// the New game preview (ui/preview.js) and their legend (ui/maplegend.js).
export const PLACES = { village: '#ff3b30', sawmill: '#ff9d1c', workshop: '#ffe93b', coalmine: '#111114', ironmine: '#c455e8', factory: '#ffffff' };
/** The shapes, in cells: a tree, a diamond, a block, a cross, a works with its saw-tooth roof. */
export const SHAPES = {
  village: ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'],
  sawmill: ['...#...', '..###..', '..###..', '.#####.', '.#####.', '#######', '#######'],
  workshop: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'],
  coalmine: ['.......', '.#####.', '.#####.', '.#####.', '.#####.', '.#####.', '.......'],
  ironmine: ['##...##', '###.###', '.#####.', '..###..', '.#####.', '###.###', '##...##'],
  factory: ['.......', '#..#..#', '##.##.#', '#######', '#######', '#######', '#######'],
};

/** Every village and industry of a map: [{ type, x, y, v (the village) or i (the industry) }] at the middle of its plot (tiles). */
export const placesOf = m => [
  ...(m.sites.villages || []).map(v => ({ type: 'village', x: v.cx ?? v.x + v.w / 2, y: v.cy ?? v.y + v.h / 2, v })),
  ...(m.sites.industries || []).map(i => ({ type: i.type, x: i.x + i.w / 2, y: i.y + i.h / 2, i }))];

/** Draw one place's mark at (x, y) on a 2D context, r: half its size, edge: the outline's width. */
export function drawPlace(g, type, x, y, r, edge) {
  const rows = SHAPES[type], n = rows.length, s = 2 * r / n, at = (o, i) => Math.round(o - r + i * s), e = Math.max(1, Math.round(edge));
  const all = (c, d) => { g.fillStyle = c; rows.forEach((row, j) => { for (const m of row.matchAll(/#+/g)) { const x0 = at(x, m.index), y0 = at(y, j); g.fillRect(x0 - d, y0 - d, at(x, m.index + m[0].length) - x0 + 2 * d, at(y, j + 1) - y0 + 2 * d); } }); };
  all(type === 'coalmine' ? '#ffffff' : '#100c10', e); all(PLACES[type], 0);
}
