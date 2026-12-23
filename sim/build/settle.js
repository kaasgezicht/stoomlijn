// Heights that the earthworks can really build (Draw and Route tools): heights.js plans with an
// estimate of what the land may do; where the real earthworks (plan.js) then run into water,
// buildings or other track, the land around that spot is held and the heights are planned again,
// a few times, so the line bridges over, keeps to the land there, or goes round in its height.
import { heights } from './heights.js';
import { planPieces } from './pieces.js';
import { checkPlan } from './plan.js';

const TRIES = 4, R = 3;      // tries, and the tiles held around a failed spot

/** Where the track bed pushed the land into water, buildings or other track: { x, y }, or null. */
function badSpot(c) {
  if (!c.reasons.some(r => r.code.startsWith('earth-'))) return null;
  const [x, y] = c.earth.from || c.earth.at;
  return { x, y };
}

/** heights() with repair: the same arguments, the same result, and bad: the spot { x, y } the
 *  earthworks still can't build, if any (the route can then search round it). */
export function settleHeights(track, moves, head, mode, joined) {
  let r = settle(track, moves, head, mode, joined);
  if (head.ground && (r.at?.i === 0 || (r.bad && Math.hypot(r.bad.x - head.x, r.bad.y - head.y) < 4))) {
    head.z += 4; const up = settle(track, moves, head, mode, joined); if (up.error || up.bad) head.z -= 4; else r = up;
  }      // it begins too low beside water: a level up
  if (mode !== 'level' || !(r.error || r.bad)) return r;
  const f = settle(track, moves, head, 'follow', joined); return f.error || f.bad ? r : { ...f, eased: true };      // level can't be built here: up and down with the land it can
}
function settle(track, moves, head, mode, joined) {
  const fix = new Set(), w = track.map.w;
  let hz = null;
  for (let k = 0; k < TRIES; k++) {
    hz = heights(track, moves, head, mode, joined, fix);
    if (hz.error) return hz;
    const p = planPieces(track, head, hz.steps);
    if (p.error) return hz;
    const bad = badSpot(checkPlan(track, p.pieces, p.spans, true));
    if (!bad) return hz;
    hz.bad = bad;
    const before = fix.size;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) fix.add((bad.y + dy) * w + bad.x + dx);
    if (fix.size === before) return hz;
  }
  const p = planPieces(track, head, hz.steps), bad = !p.error && badSpot(checkPlan(track, p.pieces, p.spans, true));
  if (!bad) delete hz.bad;
  return hz;
}
