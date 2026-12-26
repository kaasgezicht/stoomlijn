// The legend of the coloured marks on a map: every kind of place with its count. The New game
// preview puts it under its picture; in the game it shows, top left, while the map view is open.
import { T } from './strings.js';
import { PLACES, placesOf, drawPlace } from '../render/places.js';
import { plate, trainMark, RAIL } from '../render/railmap.js';
import { pxEdge, pxLine } from '../render/marks.js';

const marks = {};
const RAILWAY = { line: g => { const p = [[1, 13], [17, 5]]; pxEdge(g, p, 2); pxLine(g, p, RAIL, 2); }, station: g => plate(g, 'station', 9, 9), depot: g => plate(g, 'depot', 9, 9), train: g => trainMark(g, 8, 9, 1, 0) };
/** The mark itself as a picture, 18 x 18, the same drawing as on the map. */
function markOf(k) { if (!marks[k]) { const c = document.createElement('canvas'); c.width = c.height = 18; const g = c.getContext('2d'); if (RAILWAY[k]) RAILWAY[k](g); else drawPlace(g, k, 9, 9, 7, 2); marks[k] = c.toDataURL(); } return marks[k]; }

export const legendHTML = places => Object.keys(PLACES).map(k =>
  `<span><i class="${k}" style="background-image:url(${markOf(k)})"></i>${T.preview.places[k]}<b>${places.filter(p => p.type === k).length}</b></span>`).join('');

/** The railway's own rows, once there is track: how many stations, depots, trains (0: that row is left out). */
const railwayHTML = n => (n ? ['line', 'station', 'depot', 'train'].filter((k, i) => !i || n[i - 1]).map((k, i) => `<span class="rw"><i style="background-image:url(${markOf(k)})"></i>${T.mapRail[k]}${k === 'line' ? '' : `<b>${n[['station', 'depot', 'train'].indexOf(k)]}</b>`}</span>`).join('') : '');

/** The game's legend. update(world): show it for this game's map, or hide it (null); cheap to call every frame. */
export function createMapLegend() {
  const el = document.createElement('div');
  el.id = 'maplegend'; el.className = 'legend'; el.hidden = true;
  document.body.append(el);
  let shown = null, counts = null, fits = false, measured = 0;
  /** Its size, for the buttons that stand below or beside it; again after a turn of the phone, or once a panel no longer hides it. */
  const measure = () => { if (fits || !shown || !el.offsetHeight) return; fits = true; measured = innerWidth * 1e5 + innerHeight; for (const [k, v] of [['--legend', el.offsetHeight], ['--legendw', el.offsetWidth]]) document.body.style.setProperty(k, `${v}px`); };
  let boxes = [], next = 0, of = '';
  return {
    /** What lies over the picture, as boxes in its pixels (middle, half the size), for the names to keep off; looked at twice a second. */
    over(now, { canvas, W, H }) {
      const at = `${W},${H},${document.body.className}`; if (now < next && at === of) return boxes; next = now + 500; of = at; const c = canvas.getBoundingClientRect(), k = W / c.width;
      boxes = [...document.querySelectorAll('#hud, #maplegend, #market .buttons button, #market .panel, #trains .panel, #build, #zoom button')].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height).map(r => ({ x: ((r.left + r.right) / 2 - c.left) * k, y: ((r.top + r.bottom) / 2 - c.top) * k, w: r.width / 2 * k, h: r.height / 2 * k }));
      return boxes;
    },
    update(world) {
      const map = world?.map || null, n = world?.graph.edges.size ? [world.stations.list.size, world.stations.depots.size, world.trains.list.size] : null, key = map && String(n), size = innerWidth * 1e5 + innerHeight;
      if (map && (map !== shown || key !== counts || size !== measured)) fits = false;
      if (map === shown && key === counts) return measure();
      shown = map; counts = key; el.hidden = !map;
      if (map) { el.innerHTML = legendHTML(placesOf(map)) + railwayHTML(n); }
      measure();
    },
  };
}
