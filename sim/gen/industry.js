// Industry sites (PLAN §3): a flat footprint with its loading track straight along one axis
// on the side nearest the camera (larger y for rot 0, larger x for rot 1) and the machinery
// behind it. Each type has a ground rule; when a world has no such place the rule is
// relaxed step by step, so every type exists on every map (genInfo.relaxed counts it).
import { GROUND, FLAG } from '../map.js';
import { cornerRange, isTaken, inMap, claim, flatten, medianLevel, candidates } from './siteutil.js';

// len x depth in tiles (the track runs along len); rule thresholds from strict to none
export const INDUSTRIES = {
  sawmill:  { len: 8, depth: 4, levels: [0.3, 0.15, 0] },        // share of forest tiles around
  coalmine: { len: 8, depth: 4, levels: [6, 3, 0] },             // relief (levels) within 14 tiles
  ironmine: { len: 7, depth: 4, levels: [3, 1.5, -99] },         // how far the land behind rises
  workshop: { len: 6, depth: 3, levels: [[12, 45], [8, 100], [0, 1e9]] },   // distance to a village
  factory:  { len: 10, depth: 4, levels: [[14, 60], [8, 120], [0, 1e9]] },
};
export const INDUSTRY_TYPES = Object.keys(INDUSTRIES);
const MARGIN = 10, STEP = 4;
const KEEP = 600, LOOK = 25000;               // per shape and rule level: qualifying places kept, places looked at

/** Footprint rect of a type at rot: [w, h]. */
export const footprint = (type, rot) => { const d = INDUSTRIES[type]; return rot ? [d.depth, d.len] : [d.len, d.depth]; };

/** Place sites of every industry type: count { all, workshop } (or one number for all). Returns { placed: {type: n}, relaxed }. */
export function placeIndustries(m, sv, rng, count, objects, sites) {
  const placed = {}, W = m.w;
  let relaxed = 0;
  const per = t => (typeof count === 'number' ? count : t === 'workshop' ? count.workshop : count.all);
  if (!INDUSTRY_TYPES.some(per)) { for (const t of INDUSTRY_TYPES) placed[t] = 0; return { placed, relaxed }; }
  const flatOk = new Map();                    // "w,h" -> positions whose ground suits a site
  const shapes = (type) => [0, 1].map(rot => {
    const [w, h] = footprint(type, rot), key = `${w},${h}`;
    if (!flatOk.has(key)) {
      const list = candidates(sv, rng, STEP, w, h, MARGIN, (x, y) => {
        if (sv.bad(x, y, w, h)) return -Infinity;
        const [a, b] = cornerRange(m, x, y, w, h);
        return b - a <= 2 ? 0 : -Infinity;
      }, false);
      for (let i = list.length - 1; i > 0; i--) { const j = rng.int(i + 1), t = list[i]; list[i] = list[j]; list[j] = t; }   // a fair sample
      flatOk.set(key, list);
    }
    return { rot, w, h, list: flatOk.get(key) };
  });
  const villageDist = (x, y) => sites.villages.reduce((d, v) => Math.min(d, Math.hypot(v.cx - x, v.cy - y)), 1e9);

  for (const type of INDUSTRY_TYPES) {
    const def = INDUSTRIES[type], count = per(type);
    let n = 0;
    if (!count) { placed[type] = 0; continue; }
    const sameDist = Math.max(16, 0.5 * W / Math.sqrt(count));
    for (let lv = 0; lv < def.levels.length && n < count; lv++) {
      const thr = def.levels[lv], pool = [];
      for (const sh of shapes(type)) {
        let kept = 0;
        for (let i = 0; i < sh.list.length && i < LOOK && kept < KEEP; i++) {
          const [x, y] = sh.list[i];
          if (sv.taken[(y + (sh.h >> 1)) * W + x + (sh.w >> 1)]) continue;
          const s = rule(m, sv, type, thr, x, y, sh.w, sh.h, sh.rot, villageDist);
          if (s > -Infinity) { pool.push([x, y, sh, s + rng.next() * 0.3]); kept++; }
        }
      }
      pool.sort((a, b) => b[3] - a[3]);
      for (const [x, y, sh] of pool) {
        if (n >= count) break;
        const cx = x + sh.w / 2, cy = y + sh.h / 2;
        if (n === 0 && sv.comp[Math.floor(cy) * W + Math.floor(cx)] !== sv.main) continue;   // the first one is reachable
        if (isTaken(sv, x, y, sh.w, sh.h, 3) || !inMap(sv, x, y, sh.w, sh.h, MARGIN) || !trackEnds(m, x, y, sh.w, sh.h, sh.rot)) continue;
        if (sites.industries.some(o => Math.hypot(o.x + o.w / 2 - cx, o.y + o.h / 2 - cy) < (o.type === type ? sameDist : 14))) continue;
        laySite(m, sv, type, x, y, sh.w, sh.h, sh.rot, objects, sites);
        n++;
        if (lv > 0) relaxed++;
      }
    }
    placed[type] = n;
  }
  return { placed, relaxed };
}

/** Score of a place for a type at a rule level; -Infinity if it does not qualify. */
function rule(m, sv, type, thr, x, y, w, h, rot, villageDist) {
  const cx = x + w / 2, cy = y + h / 2, base = sv.lo[Math.floor(cy) * m.w + Math.floor(cx)];
  if (type === 'sawmill') {
    const r = 10, share = sv.trees(x - r, y - r, w + 2 * r, h + 2 * r) / ((w + 2 * r) * (h + 2 * r));
    return share >= thr ? share * 4 : -Infinity;
  }
  if (type === 'coalmine') {
    let a = 99, b = 0;
    for (let dy = -14; dy <= 14; dy += 2) for (let dx = -14; dx <= 14; dx += 2) {
      const X = Math.round(cx + dx), Y = Math.round(cy + dy);
      if (!m.inside(X, Y)) continue;
      const c = m.corner(X, Y); if (c < a) a = c; if (c > b) b = c;
    }
    return b - a >= thr && base >= 2 ? (b - a) * 0.2 : -Infinity;
  }
  if (type === 'ironmine') {                    // the strip behind the machinery side rises into a hill
    let s = 0, k = 0;
    for (let d = 1; d <= 4; d++) for (let u = 0; u < (rot ? h : w); u++) {
      const X = rot ? x - d : x + u, Y = rot ? y + u : y - d;
      if (m.inside(X, Y)) { s += m.corner(X, Y); k++; }
    }
    const rise = s / k - base;
    return rise >= thr ? Math.min(rise, 8) * 0.5 : -Infinity;
  }
  const d = villageDist(cx, cy), [lo, hi] = thr;    // workshop, factory: near a village, low down
  return d >= lo && d <= hi ? -d * 0.02 - base * 0.05 : -Infinity;
}

/** The track can leave the site: the two tiles beyond each end of the track row are dry land. */
function trackEnds(m, x, y, w, h, rot) {
  for (const k of [1, 2]) {
    const ends = rot ? [[x + w - 1, y - k], [x + w - 1, y + h - 1 + k]] : [[x - k, y + h - 1], [x + w - 1 + k, y + h - 1]];
    for (const [a, b] of ends) if (!m.inside(a, b) || (m.flags[b * m.w + a] & FLAG.water)) return false;
  }
  return true;
}

function laySite(m, sv, type, x, y, w, h, rot, objects, sites) {
  const z = medianLevel(m, x, y, w, h), id = sites.industries.length;
  flatten(m, sv, x, y, w, h, z);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const track = rot ? i === w - 1 : j === h - 1;
    claim(m, sv, x + i, y + j, GROUND.yard, !track);
  }
  const track = rot ? [x + w - 1, y, x + w - 1, y + h - 1] : [x, y + h - 1, x + w - 1, y + h - 1];
  sites.industries.push({ id, type, x, y, w, h, rot, z, track });
  objects.push({ id: objects.length, kind: type, x, y, w, h, rot: rot ? 3 : 0, z, v: 0, site: `i${id}` });   // rot 1: a quarter turn clockwise
}
