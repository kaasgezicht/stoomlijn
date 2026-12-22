// The coloured marks of villages and industries on a map: a stepped dot for a village, a square per kind
// of industry. Shared by the map view (render/mapview.js) and the New game preview (ui/preview.js).
export const PLACES = { village: '#ff3b30', sawmill: '#ff9d1c', workshop: '#ffe93b', coalmine: '#111114', ironmine: '#c455e8', factory: '#ffffff' };

/** Every village and industry of a map: [{ type, x, y, v (the village) }] at the middle of its plot (tiles). */
export const placesOf = m => [
  ...(m.sites.villages || []).map(v => ({ type: 'village', x: v.cx ?? v.x + v.w / 2, y: v.cy ?? v.y + v.h / 2, v })),
  ...(m.sites.industries || []).map(i => ({ type: i.type, x: i.x + i.w / 2, y: i.y + i.h / 2 }))];

/** Draw one place's mark at (x, y) on a 2D context, r: half its size, edge: the outline's width. */
export function drawPlace(g, type, x, y, r, edge) {
  const q = Math.round, box = (x0, y0, w, h, c) => { g.fillStyle = c; g.fillRect(q(x0), q(y0), q(w), q(h)); };
  const shape = (R, c) => { const k = type === 'village' ? R * 0.45 : 0; if (k) { box(x - R, y - R + k, 2 * R, 2 * (R - k), c); box(x - R + k, y - R, 2 * (R - k), 2 * R, c); } else box(x - R, y - R, 2 * R, 2 * R, c); };
  shape(r + edge / 2, type === 'coalmine' ? '#ffffff' : '#100c10'); shape(r - edge / 2, PLACES[type]);
}
