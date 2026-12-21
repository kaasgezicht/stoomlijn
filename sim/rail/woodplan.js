// Where the Wood station tool puts a wood station (PLAN §23): on the track row of a sawmill or a
// wood workshop, over the whole row (a drag can run it further along the line, up to the class's
// longest), plain straight level track at one height. One wood station per industry; its gantry
// spans the track and the yard behind it, so its side is always the yard's (away from the camera).
// Locked until the company has carried `unlock` passengers. Returns a plan like planStation's
// (`finish`), or { why, at }.
import { STATION_CLASSES as C } from '../data.js';
import { BIT } from '../track/bits.js';
import { finish } from './stationplan.js';

/** The sawmill or workshop whose track row holds tile (x, y), or null. */
export function rowIndustry(world, x, y) {
  for (const i of world.map.sites?.industries || []) {
    const [x0, y0, x1, y1] = i.track;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && C.wood.industries.includes(i.type)) return i;
  }
  return null;
}

export function planWood(st, spec) {
  const w = st.world, { x, y } = spec, c = C.wood;
  if ((w.passengers?.carried ?? 0) < c.unlock) return { why: 'locked', at: [x, y] };
  const ind = rowIndustry(w, x, y);
  if (!ind) return { why: 'woodRow', at: [x, y] };
  if ([...st.list.values()].some(s => s.cls === 'wood' && s.ind === ind.id)) return { why: 'woodTaken', at: [x, y] };
  const axis = ind.rot ? 1 : 0, [x0, y0, x1, y1] = ind.track;
  const tr = st.track, b = tr.bitsAt(x, y);
  if (!b) return { why: 'noTrack', at: [x, y] };
  if (b !== (axis ? BIT.Y : BIT.X)) return { why: 'notStraight', at: [x, y] };
  const at = k => (axis ? [x0, k] : [k, y0]), z = st.straight(x, y, axis) ? st.zAt(x, y, axis) : null;
  const ok = k => { const [i, j] = at(k); return st.straight(i, j, axis) && st.zAt(i, j, axis) === z && !st.blocks(i, j); };
  let lo = axis ? y0 : x0, hi = axis ? y1 : x1;
  for (let k = lo; k <= hi; k++) if (!ok(k)) return { why: z === null ? 'notLevel' : 'woodRowTrack', at: at(k) };
  if (spec.x2 !== undefined) {                       // a drag past the row's end runs the station on
    const end = axis ? spec.y2 : spec.x2;
    while (end > hi && hi - lo + 1 < c.maxLen && ok(hi + 1)) hi++;
    while (end < lo && hi - lo + 1 < c.maxLen && ok(lo - 1)) lo--;
  }
  const [sx, sy] = at(lo), len = hi - lo + 1;
  const result = { cls: 'wood', axis, x: sx, y: sy, len, side: -1, tracks: [0] };
  return finish(st, 'new', null, result, Array.from({ length: len }, (_, i) => at(lo + i)));
}
