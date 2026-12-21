// The legend of the coloured marks on a map: every kind of place with its count. The New game
// preview puts it under its picture; in the game it shows, top left, while the map view is open.
import { T } from './strings.js';
import { PLACES, placesOf } from '../render/places.js';

export const legendHTML = places => Object.entries(PLACES).map(([k, c]) =>
  `<span><i class="${k}" style="background:${c}"></i>${T.preview.places[k]}<b>${places.filter(p => p.type === k).length}</b></span>`).join('');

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
