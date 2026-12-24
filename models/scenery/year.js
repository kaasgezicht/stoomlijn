// What a year does to trees and undergrowth (PLAN §91): the colour of their leaves, how many hang there still, blossom and fruit, and the bare
// twigs that show once they are gone. A plant of plants.js is dressed for a step of the year (render/season.js); each look a little earlier or
// later than the next, so that a wood never turns all at once. Steps in which a look is the same share one sprite.
import { C, hash } from '../../render/voxel.js';
import { limb } from '../../render/foliage.js';
import { STAGES, monthOf, between } from '../../render/season.js';
import { LEAVES, BARK, DOTS } from './leaves.js';
import { LOOKS } from './looks.js';
import { grow, leafOf } from './plants.js';

const ramp = (...a) => a.map(C);
const GOLD = ramp('#4a2f1c', '#74481f', '#a06a22', '#c78f2b', '#e0b13c', '#f0cd5a', '#f8e388'), RUST = ramp('#351a18', '#54251b', '#7c361f', '#a54e26', '#c66e31', '#de9347', '#efba6b'),
  RED = ramp('#331419', '#54191d', '#7d2521', '#a53928', '#c65635', '#dd7c4a', '#eea56b'), TAN = ramp('#30231b', '#4a3421', '#6b4a29', '#8d6633', '#ab8342', '#c7a359', '#dec27c'), STRAW = ramp('#453a29', '#645439', '#857149', '#a58f5d', '#c1ab75', '#d8c591', '#eadcb0'),
  BRAMBLE = ramp('#1d1c20', '#2f2926', '#46382b', '#5f4b33', '#78653f', '#92814f', '#ad9d66');
const DEAD = ramp('#2c211a', '#413024', '#574130', '#6e543d', '#866a4d', '#9d8160', '#b39a77');
const mix = (a, b, f) => { let c = 255 << 24; for (const s of [0, 8, 16]) c |= Math.round(((a >>> s) & 255) * (1 - f) + ((b >>> s) & 255) * f) << s; return c >>> 0; };
const YOUNG = C('#c6dc62'), fresh = r => r.map((c, i) => mix(c, YOUNG, 0.1 + 0.05 * i));      // the green of May
// by leaf: its autumn colour, how much later than others it turns and comes out (months), what becomes of the leaves: 'fall' or 'stay' (dead, or evergreen)
const HABIT = {
  oak: [TAN, 0.4, 'fall'], beech: [RUST, 0.2, 'fall'], birch: [GOLD, -0.3, 'fall'], golden: [GOLD, -0.6, 'fall'], poplar: [GOLD, -0.2, 'fall'], willow: [GOLD, 0.3, 'fall'], chestnut: [RUST, -0.5, 'fall'], apple: [TAN, 0, 'fall'],
  thorn: [RED, 0, 'fall'], larch: [GOLD, 0.5, 'fall'], bramble: [BRAMBLE, 0.4, 'stay'], fern: [RUST, -0.4, 'stay', DEAD], reed: [STRAW, -0.3, 'stay'],
};
const keysOf = new Map();
function rampAt(leaf, month) {
  const summer = LEAVES.summer[leaf], h = HABIT[leaf]; if (!h) return summer;
  let k = keysOf.get(leaf); if (!k) { const f = fresh(summer); keysOf.set(leaf, k = [[0, f], [1.6, f], [3, summer], [5.7, summer], [7.2, h[0]], [8.8, h[3] || h[0]], [10.7, h[3] || h[0]], [10.8, f]]); } return between(k, month);
}
const slope = (m, a, b) => Math.max(0, Math.min(1, (m - a) / (b - a)));
/** How much of its leaves a tree that sheds them has. */
const leavesAt = m => (m < 6 ? 1 : m < 10 ? 1 - slope(m, 7.1, 8.9) : 0.8 * slope(m, 10.8, 12));

/** A look at a step of the year: { ramp, leaves 0..1, bloom, fruit }. */
export function stateOf(id, stage) {
  const l = LOOKS[id], leaf = leafOf(l.kind, l.look), h = HABIT[leaf], own = (hash(id, 91) - 0.5) * 0.9, m = (monthOf(stage) - (h ? h[1] * (stage > 9 && stage < 20 ? 1 : 0.4) : 0) - own * 0.8 + 12) % 12, still = !h || h[2] === 'stay';
  const leaves = still ? 1 : Math.round(leavesAt(m) * 5) / 5, r = rampAt(leaf, Math.round(m * 2) / 2 % 12), spring = m > 0.7 && m < 2.6;
  return { ramp: r, leaves, fall: !still, bloom: l.kind === 'chestnut' ? m > 1.1 && m < 2.7 : l.kind === 'gorse' ? (m > 11 || m < 3 ? 1 : 0.25) : l.kind === 'thorn' || l.kind === 'hedge' ? m > 1.2 && m < 2.9 : l.kind === 'bramble' ? m > 2.8 && m < 5 : spring, fruit: l.kind === 'bramble' ? m > 4.6 && m < 7.5 : l.kind === 'apple' ? m > 4.4 && m < 7.4 : m > 5.6 && m < 9.4 };
}
const firsts = [];
/** The first step in which this look is the same as in this one: what its sprite is called by. */
export function stepOf(id, stage) {
  const l = firsts[id] ||= []; if (l[stage] !== undefined) return l[stage];
  const seen = new Map(); for (let s = 0; s < STAGES; s++) { const q = stateOf(id, s), key = q.leaves ? JSON.stringify(q) : 'bare' + q.fruit; if (!seen.has(key)) seen.set(key, s); l[s] = seen.get(key); }
  return l[stage];
}

/** The twigs of a crown that has lost its leaves: each clump is reached from the nearest wood that is there already, so boughs fork again and again. */
function twigs(parts, clumps, bark, seed) {
  const nodes = [], out = []; let foot = 1e9, top = 0; for (const p of parts) if (p.limb) { foot = Math.min(foot, p.a[2]); top = Math.max(top, p.b[2]); }
  for (const p of parts) if (p.limb) for (let i = 0; i <= 6; i++) { const t = i / 6, z = p.a[2] + (p.b[2] - p.a[2]) * t; if (z > top * 0.3) nodes.push([p.a[0] + (p.b[0] - p.a[0]) * t, p.a[1] + (p.b[1] - p.a[1]) * t, z, Math.max(0.16, (p.ra + (p.rb - p.ra) * t) * 0.55)]); }
  const order = clumps.map((c, i) => [hash(i * 5 + seed, 77), c]).sort((a, b) => a[0] - b[0]);
  for (const [u, c] of order) {
    if (!nodes.length || (foot > 1e8 && hash(c.x * 9, c.y * 9) < 0.4)) nodes.push([c.x * 0.8, c.y * 0.8, -0.3, 0.3]);
    let n = null, best = 1e9; for (const q of nodes) { const dz = c.z - q[2], d = Math.hypot(c.x - q[0], c.y - q[1], dz) + (dz < 0 ? -dz * (c.hang > 1.4 ? 0.2 : 1.6) : 0) - q[3]; if (d < best) { best = d; n = q; } }
    const r = Math.min(n[3], 0.34), hang = c.hang > 1.6, mid = [(n[0] + c.x) / 2 + (u - 0.5) * 0.8, (n[1] + c.y) / 2 + (hash(seed, c.x * 31) - 0.5) * 0.8, (n[2] + c.z) / 2 + (hang ? 0.4 : -0.35)], tip = [c.x, c.y, c.z + (hang ? -c.r : c.r * 0.5)];
    out.push(limb(n.slice(0, 3), mid, r, r * 0.75, bark, null, true), limb(mid, tip, r * 0.75, Math.max(0.08, r * 0.4), bark, null, true)); nodes.push([...mid, r * 0.72], [...tip, r * 0.45]);
    if (c.r > 1.1 && u < 0.6) for (const s of [-1, 1]) { const a = Math.atan2(c.y, c.x) + s * (0.7 + u * 0.6), l = c.r * (0.7 + 0.5 * u); out.push(limb(mid, [mid[0] + Math.cos(a) * l, mid[1] + Math.sin(a) * l, mid[2] + (hang ? -l : l * 0.8)], r * 0.5, 0.07, bark, null, true)); }
  }
  return out.map(p => ({ ...p, twig: true }));
}
const ASH = ramp('#46413d', '#59534c', '#6d665c', '#827a6d', '#978f80', '#aca494'), UMBER = ramp('#3b2d24', '#4d3b2e', '#614b39', '#765d46', '#8b7055', '#a08565');      // twigs are lighter than the trunk and hardly in shadow: a bare wood is a haze, not a tangle
const WOOD = { oak: UMBER, chestnut: UMBER, thorn: UMBER, larch: UMBER, beech: ASH, birch: ramp('#4d3a3c', '#624a48', '#785c57', '#8e7168', '#a4887b', '#ba9f90'), poplar: ASH, willow: ramp('#3b2c18', '#5b4522', '#80642e', '#a5843d', '#c5a452', '#ddc273'), apple: ASH };

/** The parts of look `id` for a step of the year; without one as they are in plants.js. */
export function plantAt(id, stage) {
  const { kind, v, age, look } = LOOKS[id]; if (stage === undefined) return grow(kind, v, age, look);
  const q = stateOf(id, stage), leaf = leafOf(kind, look), plant = grow(kind, v, age, look, q.ramp), clumps = plant.parts.filter(p => !p.limb && p.ramp === q.ramp), rest = plant.parts.filter(p => p.limb || p.ramp !== q.ramp), dots = p => {
    if (kind === 'gorse') return { many: p.many * q.bloom }; if (kind === 'bramble') return { dot: q.fruit ? DOTS.berry : DOTS.pink, many: q.bloom || q.fruit ? p.many : 0 };
    if (kind === 'apple') return q.bloom ? { dot: look.bloom ? DOTS.pink : DOTS.white, many: 0.5 } : { dot: DOTS.apple, many: q.fruit ? 0.08 : 0 };
    if (kind === 'thorn') return q.bloom ? { dot: DOTS.white, many: look.bloom === false ? 0.12 : 0.48 } : { dot: DOTS.apple, many: q.fruit ? 0.12 : 0 }; if (kind === 'hedge') return { dot: q.bloom ? DOTS.white : DOTS.apple, many: q.bloom ? 0.14 : q.fruit ? 0.05 : 0 }; return {};
  };
  const top = Math.max(...clumps.map(c => c.z)), parts = kind === 'chestnut' && !q.bloom ? rest.filter(p => p.limb) : q.fall && q.leaves < 0.95 ? rest.map(p => (p.limb && p.ra < 0.25 && p.rb < 0.13 ? { ...p, twig: true } : p)) : rest, wood = q.fall && q.leaves < 0.95 ? twigs(kind === 'poplar' ? [...plant.parts, limb([0, 0, 1], [0, 0, Math.max(...clumps.map(c => c.z))], 0.3, 0.12, BARK.grey)] : plant.parts, clumps, WOOD[leaf] || BARK.brown, id) : [];
  if (kind === 'poplar' && wood.length) wood.push({ ...limb([0, 0, 5], [0, 0, top], 0.4, 0.14, BARK.grey, null, true), twig: true });
  const few = q.leaves < 0.95, left = clumps.filter((p, i) => q.leaves && (!few || hash(i * 3 + id, 41) < 0.35 + q.leaves * 0.65)).map(p => ({ ...p, ...dots(p), thin: few ? 0.75 - q.leaves * 0.6 : 0 }));
  if (kind === 'fern' && stage > 13) for (const p of left) p.z *= 0.6;
  return { parts: [...parts, ...wood, ...left], crown: plant.crown, bare: plant.bare || (q.fall && q.leaves < 0.95) };
}
const wide = [];
/** How far from its trunk a tree that loses its leaves drops them (units); 0: it keeps them, or is only a bush. */
export function sheds(id) { if (wide[id] === undefined) { const l = LOOKS[id], h = l && HABIT[leafOf(l.kind, l.look)]; wide[id] = h && h[2] === 'fall' && !['thorn', 'hedge', 'sapling'].includes(l.kind) ? grow(l.kind, l.v, l.age, l.look).crown.r : 0; } return wide[id]; }
