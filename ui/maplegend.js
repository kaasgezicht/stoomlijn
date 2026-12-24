// The legend of the coloured marks on a map: every kind of place with its count. The New game
// preview puts it under its picture; in the game it shows, top left, while the map view is open.
import { T } from './strings.js';
import { PLACES, placesOf, drawPlace } from '../render/places.js';

const marks = {};
/** The mark itself as a picture, 18 x 18, the same drawing as on the map. */
function markOf(k) { if (!marks[k]) { const c = document.createElement('canvas'); c.width = c.height = 18; drawPlace(c.getContext('2d'), k, 9, 9, 7, 2); marks[k] = c.toDataURL(); } return marks[k]; }

export const legendHTML = places => Object.keys(PLACES).map(k =>
  `<span><i class="${k}" style="background-image:url(${markOf(k)})"></i>${T.preview.places[k]}<b>${places.filter(p => p.type === k).length}</b></span>`).join('');

/** The game's legend. update(map): show it for this map, or hide it (null); cheap to call every frame. */
export function createMapLegend() {
  const el = document.createElement('div');
  el.id = 'maplegend'; el.className = 'legend'; el.hidden = true;
  document.body.append(el);
  let shown = null;
  return {
    update(map) {
      if (map === shown) return;
      shown = map; el.hidden = !map;
      if (map) el.innerHTML = legendHTML(placesOf(map));
    },
  };
}
