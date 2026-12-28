// Names for the mines, sawmills, workshops and factories (Q3, PLAN §114), after where they lie: the nearest village ("Dunmere
// Coal Mine"), the land around ("Mill Beck Sawmill": a lake, the coast, a river, a hill, a wood), or the side of the village
// ("North Dunmere Coal Mine"). Made with the map from the seed and the land as it was made, so a save needs no room for them.
import { NAMES } from '../data.js';
import { FLAG } from '../map.js';

const NEAR = 40, AROUND = 10, HILL = 4, WOOD = 0.3;                  // tiles to a village that lends its name; tiles looked at; levels above the land around; share of trees
const LEAST = { coast: 12, lake: 8, river: 6 };                      // tiles of water that make a place one by the water

/** What the land around a works is: the kinds that fit, the most telling first. */
export function landAround(m, i) {
  const n = { coast: 0, lake: 0, river: 0 }; let trees = 0, all = 0, own = 0, sum = 0, k = 0;
  for (let y = Math.max(0, i.y - AROUND); y < Math.min(m.h, i.y + i.h + AROUND); y++) for (let x = Math.max(0, i.x - AROUND); x < Math.min(m.w, i.x + i.w + AROUND); x++) {
    const f = m.flagsAt(x, y); all++;
    if (f & FLAG.water) n[f & FLAG.river ? 'river' : f & FLAG.lake ? 'lake' : 'coast']++; else if (f & FLAG.treeMask) trees++;
  }
  const cx = i.x + i.w / 2, cy = i.y + i.h / 2; own = m.corner(Math.round(cx), Math.round(cy));
  for (let a = 0; a < 16; a++) { const x = Math.round(cx + 24 * Math.cos(a * Math.PI / 8)), y = Math.round(cy + 24 * Math.sin(a * Math.PI / 8)); if (m.inside(x, y)) { sum += m.corner(x, y); k++; } }
  const out = Object.keys(LEAST).filter(q => n[q] >= LEAST[q]); if (k && own - sum / k >= HILL) out.push('hill'); if (trees / all >= WOOD) out.push('wood');
  return out;
}

const side = (v, x, y) => { const dx = x - v.cx, dy = y - v.cy; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north'); };

/** A name for each of the industries (in place). The villages have theirs. */
export function nameWorks(m, sites, rng) {
  const L = NAMES.land, P = NAMES.places, used = new Set(), pools = {};
  for (const [k, list] of Object.entries(L)) { const p = pools[k] = [...list]; for (let i = p.length - 1; i > 0; i--) { const j = rng.int(i + 1); [p[i], p[j]] = [p[j], p[i]]; } }
  const towns = i => { const x = i.x + i.w / 2, y = i.y + i.h / 2; return sites.villages.map(v => [Math.hypot(v.cx - x, v.cy - y), v]).sort((a, b) => a[0] - b[0] || a[1].id - b[1].id); };
  const order = sites.industries.map(i => [towns(i), i]).sort((a, b) => (a[0][0]?.[0] ?? 1e9) - (b[0][0]?.[0] ?? 1e9) || a[1].id - b[1].id);      // the one nearest to a village gets its name
  const give = (i, place) => { const n = place && `${place} ${NAMES.industries[i.type]}`; if (!n || used.has(n)) return false; used.add(n); i.name = n; return true; };
  for (const [near, i] of order) {
    const [d, v] = near[0] || [1e9, null];
    if (d <= NEAR && give(i, v.name)) continue;
    const kind = landAround(m, i).find(k => pools[k].length); if (kind && give(i, pools[kind].pop())) continue;
    if (v && (give(i, `${P[side(v, i.x + i.w / 2, i.y + i.h / 2)]} ${v.name}`) || (d > NEAR && give(i, v.name)))) continue;
    if (pools.open.length && give(i, pools.open.pop())) continue;
    let made; do made = `${rng.pick(NAMES.heads)}${rng.pick(NAMES.tails)}${used.size > 500 ? ` ${used.size}` : ''}`; while (sites.villages.some(q => q.name === made) || !give(i, made));
  }
}
