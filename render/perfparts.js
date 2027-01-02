// Which methods of the view belong to which part of a picture, for measuring (core/perf.js, PLAN §132.2). Called again now and then: workers may have come since.
const LIST = [
  ['', 'draw', 'screen'], ['', 'present', 'screen'], ['', 'close', 'trains'], ['', 'far', 'trains'], ['', 'ground', 'land'], ['', 'ahead', 'buildings'], ['', 'finish', 'light'],
  ['chunks', 'compose', 'land'], ['chunks', 'pump', 'land'], ['chunks', 'layWorks', 'track'], ['chunks', 'setSeason', 'land'], ['chunks', 'receive', 'arrive'], ['fine', 'draw', 'land'],
  ['track', 'draw', 'track'], ['track', 'mend', 'trains'], ['lines', 'find', 'track'], ['lines', 'paint', 'track'],
  ['built', 'ask', 'buildings'], ['built', 'ahead', 'buildings'], ['built', 'draw', 'buildings'], ['green', 'ask', 'trees'], ['green', 'ahead', 'trees'], ['green', 'draw', 'trees'], ['green', 'setSeason', 'trees'],
  ['farms', 'update', 'land'], ['farms', 'lay', 'land'], ['farms', 'sprites', 'land'], ['animals', 'draw', 'trains'], ['animals', 'near', 'trains'],
  ['light', 'grade', 'light'], ['light', 'under', 'light'], ['sun', 'draw', 'light'], ['fog', 'draw', 'weather'], ['mapView', 'draw', 'map'], ['mapView', 'under', 'map'], ['mapView', 'ready', 'map'], ['mapView', 'setSeason', 'map'],
];
export function watchView(perf, wv, atlas) {
  for (const [of, name, part] of LIST) perf.wrap(of ? wv[of] : wv, name, part);
  for (const sprites of [wv.built.sprites, atlas?.close]) for (const s of sprites?.pool || []) perf.wrap(s.worker, 'onmessage', 'arrive');
}
const AFTER = 800;      // ms after a zoom that still belong to it
const making = s => (s ? s.want.size + s.busy.size : 0);
/** What the picture just drawn was like (NOTES in core/perf.js). was: { x, y } the view's middle in the one before, kept here. */
export function noteView(perf, wv, atlas, was, rest) {
  const c = wv.cam, t = perf.clock(), zooms = c.anim || c.pinch, i = wv.chunks, slid = Math.abs(c.x - was.x) + Math.abs(c.y - was.y) > 0.01, fresh = wv.madeAt !== was.madeAt ? 1 : 0; was.x = c.x; was.y = c.y; was.madeAt = wv.madeAt; if (zooms) was.zoomed = t;
  perf.note({ zoom: Math.round(c.vis * 1000) / 1000, moves: zooms ? 2 : t - was.zoomed < AFTER ? 3 : slid ? 1 : 0, fresh, missing: wv.last.missing || 0, queued: i.queue.size, busy: i.busy.size, sprites: making(wv.built.sprites), bodies: making(atlas?.close), ...rest });
}
