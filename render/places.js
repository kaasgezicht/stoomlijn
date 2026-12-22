// The coloured marks of villages and industries on a map: a dot for a village, a square per kind
// of industry. Shared by the map view (render/mapview.js) and the New game preview (ui/preview.js).
export const PLACES = { village: '#ff3b30', sawmill: '#ff9d1c', workshop: '#ffe93b', coalmine: '#111114', ironmine: '#c455e8', factory: '#ffffff' };

/** Every village and industry of a map: [{ type, x, y, v (the village) }] at the middle of its plot (tiles). */
export const placesOf = m => [
  ...(m.sites.villages || []).map(v => ({ type: 'village', x: v.cx ?? v.x + v.w / 2, y: v.cy ?? v.y + v.h / 2, v })),
  ...(m.sites.industries || []).map(i => ({ type: i.type, x: i.x + i.w / 2, y: i.y + i.h / 2 }))];

/** Draw one place's mark at (x, y) on a 2D context, r: half its size, edge: the outline's width. */
export function drawPlace(g, type, x, y, r, edge) {
  g.beginPath();
  if (type === 'village') g.arc(x, y, r, 0, Math.PI * 2); else g.rect(x - r, y - r, 2 * r, 2 * r);
  g.fillStyle = PLACES[type]; g.fill();
  g.lineWidth = edge; g.strokeStyle = type === 'coalmine' ? '#ffffff' : '#14181c'; g.stroke();
}
