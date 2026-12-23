// The machines of the works on the screen (PLAN §78), as the world view takes them. What stands still goes with the parts of stations
// into the still picture; what moves is a sprite for each step of it, in the finest there is. All steps are asked for as soon as a
// machine is in sight, and until the right one is there the nearest shows. Falling coal, water and ropes are drawn here, as long as they are.
import { MACHINES, stepOf } from '../models/machines.js';
import { stationPart } from './stationparts.js';
import { C, LG, hash } from './voxel.js';

const NOTHING = { x0: 0, nx: 0, nz: 0, on: new Uint8Array(0) }, NO_GEAR = () => [];
/** The finest picture of a machine at a phase, or of the step nearest to it. */
function finest(close, name, th, ph, S) {
  const p = MACHINES[name].phases || 1; if (p === 1) return close.part(name, th, S);
  let best = null; const at = Math.floor(ph * p + 1e-6) % p;
  for (let k = 0; k < p; k++) { const d = Math.min((k - at + p) % p, (at - k + p) % p), m = close.part(`${name}#${k}`, th, S, d ? 0.6 : 0); if (!m) continue; const off = d - m.S / 8; if (!best || off < best.off) best = { m, off }; }
  return best?.m || null;
}
/** A machine at (X, Y, Z), its heading and phase, h over the ground (null: it throws no shadow), as an entry of the world view's `extra`. */
export function machine(atlas, name, th, X, Y, Z, ph = 0, h = 0, vis = 1) {
  const d = MACHINES[name]; ph -= Math.floor(ph);
  if (d.still) return stationPart(atlas, { name: stepOf(name, ph), th, X, Y, Z, low: d.low }, vis);
  const spr = atlas.sprite(name, th, ph), S = vis > 2 ? 4 : vis > 1 ? 2 : 1, m = S > 1 ? finest(atlas.close, name, th, ph, S) : null; if (!m) return { spr, X, Y, Z };
  return { spr, made: m.S === 4 ? m : null, fine: m.S === 4 ? null : m.spr, gear: NO_GEAR, X, Y, Z, cast: h === null ? null : { ground: m.ground, S: m.S, X: X - LG[0] * h, Y: Y - LG[1] * h, Z: Z - h } };
}

/** A sprite that is made at any size: f(S) for the zoom. */
export function billboard(f, X, Y, Z, vis) {
  const spr = f(1); if (vis <= 1) return { spr, X, Y, Z };
  const s = f(vis > 2 ? 4 : 2); s.th = 0; s.shade = NOTHING; return { spr, made: vis > 2 ? { spr: s, th: 0, shade: NOTHING } : null, fine: vis > 2 ? null : s, gear: NO_GEAR, cast: null, X, Y, Z };
}

const COLOURS = { rope: ['#2a2622', '#5a5248', '#3b352f'], coal: ['#17161a', '#2c2b31', '#4a4952'], iron: ['#502421', '#96492d', '#cd7c4c'], water: ['#4a93ba', '#a2d6ea', '#f2fcff'] }, INK = Object.fromEntries(Object.entries(COLOURS).map(([k, l]) => [k, l.map(C)])), kept = new Map();
const keep = (key, make) => { let s = kept.get(key); if (!s) { if (kept.size > 900) kept.clear(); kept.set(key, s = make()); } return s; };
/** A wire rope of h units, S pixels a unit: two strands that wind round each other. Each pixel's depth is its height. */
export const rope = h => S => { const H = Math.max(1, Math.round(h * S)); return keep(`r${H}/${S}`, () => {
  const w = S > 2 ? 2 : 1, col = new Uint32Array(w * H), dep = new Float32Array(w * H); for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { col[y * w + x] = INK.rope[S < 4 ? ((y & 3) === 1 ? 1 : 0) : ((y >> 1) + x) % 3 === 0 ? 1 : x ? 0 : 2]; dep[y * w + x] = (H - y - 0.5) / S; }
  return { w, h: H, ox: S > 2 ? -1 : 0, oy: -H, col, dep }; }); };
const LOOP = 8, SPEED = 8;                    // units after which what falls looks the same again; and pictures of one loop
/** Coal, ore ('iron') or water that falls h units, w wide; run (0..1, going round) moves it down by LOOP units. */
export const stream = (kind, h, run, w = 5) => S => { const H = Math.max(2, Math.round(h * S)), n = SPEED * (S > 1 ? 4 : 1), f = Math.floor((run - Math.floor(run)) * n); return keep(`${kind}${H}/${S}/${f}/${w}`, () => {
  const W = Math.round(w * S) | 1, col = new Uint32Array(W * H), dep = new Float32Array(W * H).fill(-Infinity), l = S > 1 ? 0.5 : 1, water = kind === 'water';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = ((y / S - f * LOOP / n) % LOOP + LOOP) % LOOP, i = Math.floor(x / S / l), side = Math.abs((x + 0.5) / W * 2 - 1), r = water ? hash(i + 3, Math.floor(v / (l * 4)) + i * 7) : hash(i + 7, Math.floor(v / l));
    if (r < (water ? (side > 0.75 ? 0.5 : 0) : side > 0.6 ? 0.62 : 0.2)) continue; col[y * W + x] = INK[kind][Math.floor(r * 97) % 3]; dep[y * W + x] = (H - y - 0.5) / S;
  }
  return { w: W, h: H, ox: -(W >> 1), oy: -H, col, dep }; }); };
