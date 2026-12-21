// The New game panel's map preview: the real map for the chosen size, seed and settings, made in
// the generator's worker a moment after the last change and drawn flat (north up) with a coloured
// mark for every village and industry, a legend with their counts, and a full-screen view on a tap.
// Start reuses the map when it matches, so it is not made twice.
import { T } from './strings.js';
import { makeMap } from '../core/worldgen.js';
import { flatImage } from '../render/mapview.js';

export const PLACES = { village: '#ff3b30', sawmill: '#ff9d1c', workshop: '#ffe93b', coalmine: '#111114', ironmine: '#c455e8', factory: '#ffffff' };
const DELAY = 500, SIDE = 720;

export const previewHTML = () => `<div class="preview" data-preview>
  <button class="map" data-act="enlarge" title="${T.preview.enlarge}" aria-label="${T.preview.label}"><canvas width="${SIDE}" height="${SIDE}"></canvas><span class="wait">${T.preview.drawing(0)}</span></button>
  <div class="legend"></div></div>`;

/** Every village and industry of a map: [{ type, x, y }] at the middle of its plot (tiles). */
export const placesOf = m => [
  ...(m.sites.villages || []).map(v => ({ type: 'village', x: v.cx ?? v.x + v.w / 2, y: v.cy ?? v.y + v.h / 2 })),
  ...(m.sites.industries || []).map(i => ({ type: i.type, x: i.x + i.w / 2, y: i.y + i.h / 2 }))];

const legendHTML = places => Object.entries(PLACES).map(([k, c]) =>
  `<span><i class="${k}" style="background:${c}"></i>${T.preview.places[k]}<b>${places.filter(p => p.type === k).length}</b></span>`).join('');

/** Draw the land, then a mark per place (a dot for a village, a square for an industry). */
function paint(canvas, land, places, size) {
  const g = canvas.getContext('2d'), side = canvas.width, k = side / size;
  g.imageSmoothingEnabled = size > side; g.imageSmoothingQuality = 'high';
  g.drawImage(land, 0, 0, side, side);
  const r = side / 90;
  for (const p of places) {
    g.beginPath();
    if (p.type === 'village') g.arc(p.x * k, p.y * k, r, 0, Math.PI * 2); else g.rect(p.x * k - r, p.y * k - r, 2 * r, 2 * r);
    g.fillStyle = PLACES[p.type]; g.fill();
    g.lineWidth = side / 360; g.strokeStyle = p.type === 'coalmine' ? '#ffffff' : '#14181c'; g.stroke();
  }
}

/** @param {HTMLElement} el the menu overlay */
export function createPreview(el) {
  let job = null, timer = 0, shown = null;   // job: { key, stop, promise, listen, done }; shown: the last picture
  const key = s => JSON.stringify([s.size, s.seed, s.gen]);
  const box = () => el.querySelector('[data-preview]');
  const wait = text => { const w = box()?.querySelector('.wait'); if (w) { w.textContent = text || ''; w.hidden = !text; } };

  function show() {
    const b = box(); if (!b || !shown) return;
    for (const c of el.querySelectorAll('[data-preview] canvas, .zoomed canvas')) paint(c, shown.land, shown.places, shown.size);
    for (const l of el.querySelectorAll('[data-preview] .legend, .zoomed .legend')) l.innerHTML = legendHTML(shown.places);
  }

  function start(settings, k) {
    const stop = new AbortController(), j = { key: k, stop, listen: null, done: false };
    j.promise = makeMap(settings.size, settings.seed, settings.gen, (f, stage) => {
      j.listen?.(f, stage);
      if (job === j) wait(T.preview.drawing(Math.round(f * 100)));
    }, stop.signal);
    job = j;
    j.promise.then(map => {
      if (job !== j) return;
      j.done = true;
      const land = new OffscreenCanvas(map.w, map.h);
      land.getContext('2d').putImageData(flatImage(map), 0, 0);
      shown = { land, places: placesOf(map), size: map.w, key: k };
      show(); wait('');
    }, e => { if (job === j && e.name !== 'AbortError') { job = null; wait(T.preview.failed); } });
  }

  function halt() { clearTimeout(timer); job?.stop.abort(); job = null; }

  return {
    /** The settings changed (or the panel was drawn): make their map after `delay` ms. */
    ask(settings, delay = DELAY) {
      clearTimeout(timer);
      show();                                                    // a redrawn panel keeps the last picture meanwhile
      const k = key(settings);
      if (job?.key === k) { if (job.done) wait(''); return; }
      job?.stop.abort(); job = null;
      wait(T.preview.drawing(0));
      if (settings.seed) timer = setTimeout(() => start(settings, k), delay);
    },
    /** For Start: the map for exactly these settings as (onProgress) => Promise, or null. It is handed out once. */
    take(settings) {
      clearTimeout(timer);
      const j = job && job.key === key(settings) ? job : null;
      if (!j) { halt(); return null; }
      job = null; shown = null;
      return onProgress => { j.listen = onProgress; return j.promise; };
    },
    /** The panel is gone: stop the worker (a finished map is kept). */
    stop() { if (job && !job.done) halt(); else clearTimeout(timer); },
    enlarge() {
      if (!shown) return;
      el.insertAdjacentHTML('beforeend', `<div class="zoomed" data-act="shrink" title="${T.preview.close}"><div class="box"><canvas width="1440" height="1440"></canvas></div><div class="legend"></div></div>`);
      show();
    },
    shrink() { el.querySelector('.zoomed')?.remove(); },
  };
}
