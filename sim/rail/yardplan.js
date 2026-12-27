// Where the Wood tool and the Coal & iron tool put a station (PLAN §23, §25): on the track row of an
// industry of its class (data/stations.json `industries`), over the whole row (a drag can run it
// further along the line, up to the class's longest), plain straight level track at one height. One
// per industry; its machinery stands on the yard's side (away from the camera). Locked until
// its works' stage is open (stages.js). Returns a plan like planStation's (`finish`), or { why, at }.
import { STATION_CLASSES as C } from '../data.js';
import { BIT } from '../track/bits.js';
import { finish } from './stationplan.js';

/** Is this class a station of an industry's yard (no platforms, no passengers)? */
export const isYard = cls => !!C[cls].industries;

/** The industry of class cls whose track row holds tile (x, y), or null. */
export function rowIndustry(world, x, y, cls) {
  for (const i of world.map.sites?.industries || []) {
    const [x0, y0, x1, y1] = i.track;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && C[cls].industries.includes(i.type)) return i;
  }
  return null;
}

export function planYard(st, spec) {
  const w = st.world, { x, y, cls } = spec, c = C[cls], ind = rowIndustry(w, x, y, cls), shut = ind ? w.stages.waits(ind.type) : !w.stages.tool(cls) && (cls === 'bulk' ? 'iron' : cls);
  if (shut) return { why: `${shut}Locked`, at: [x, y] };
  if (!ind) return { why: `${cls}Row`, at: [x, y] };
  if ([...st.list.values()].some(s => s.cls === cls && s.ind === ind.id)) return { why: 'yardTaken', at: [x, y] };
  const axis = ind.rot ? 1 : 0, [x0, y0, x1, y1] = ind.track;
  const tr = st.track, b = tr.bitsAt(x, y);
  if (!b) return { why: 'noTrack', at: [x, y] };
  if (b !== (axis ? BIT.Y : BIT.X)) return { why: 'notStraight', at: [x, y] };
  const at = k => (axis ? [x0, k] : [k, y0]), z = st.straight(x, y, axis) ? st.zAt(x, y, axis) : null;
  const ok = k => { const [i, j] = at(k); return st.straight(i, j, axis) && st.zAt(i, j, axis) === z && !st.blocks(i, j); };
  let lo = axis ? y0 : x0, hi = axis ? y1 : x1;
  for (let k = lo; k <= hi; k++) if (!ok(k)) return { why: z === null ? 'notLevel' : 'yardRowTrack', at: at(k) };
  if (spec.x2 !== undefined) {                       // a drag past the row's end runs the station on
    const end = axis ? spec.y2 : spec.x2;
    while (end > hi && hi - lo + 1 < c.maxLen && ok(hi + 1)) hi++;
    while (end < lo && hi - lo + 1 < c.maxLen && ok(lo - 1)) lo--;
  }
  const [sx, sy] = at(lo), len = hi - lo + 1;
  const result = { cls, axis, x: sx, y: sy, len, side: -1, tracks: [0] };
  return finish(st, 'new', null, result, Array.from({ length: len }, (_, i) => at(lo + i)));
}
