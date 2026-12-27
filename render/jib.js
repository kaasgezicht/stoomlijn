// The crane of the repair engine (S2, PLAN §118.5): drawn where it stands, whatever way it is turned, over the engine's own sprite. At 2x and 4x straight
// into the picture; at 1x and further out as a sprite made here from twice the size, as all that rolls is (lodmake.js), and kept.
import { drawLive } from './live.js';
import { crop } from './finemake.js';
import { shrink } from './lod.js';
import { PALETTE } from '../models/palette.js';
import { DETAILED } from '../models/detailed.js';
import { LG } from './voxel.js';
import { head, hookAt, loose, RAIL } from '../models/locos/cranetank.js';

/** pose: (world, train) -> pose, to look at the crane however one likes (scene craneengine); without it, it stands as its work says (mending.js). */
export const cranes = { pose: null };
export const hasJib = name => !!DETAILED[name]?.jib;

/** Draw it into a frame of S pixels a unit, its engine at heading th with its origin at (x, y). */
export const drawJib = (frame, name, pose, th, x, y, d, S) => drawLive(frame, DETAILED[name].jib(pose, S), th + pose.turn, x, y, d, S, PALETTE);

const kept = new Map(), TURNS = 128, PI = Math.PI, MOST = 400, A = 100, B = 110;
/** The same as a sprite of one pixel a unit: 128 ways round, its reach and hook in steps of about a pixel. */
export function jibSprite(name, pose, th) {
  const k = ((Math.round((th + pose.turn) / (2 * Math.PI) * TURNS) % TURNS) + TURNS) % TURNS, out = Math.round(pose.out * 16), down = Math.round(pose.down * 16), back = Math.round(pose.back || 0), key = `${name} ${k} ${out} ${down} ${back}`; let s = kept.get(key); if (s) return s;
  const W = 2 * A, H = 2 * B, f = { W, H, FB: new Uint32Array(W * H), FD: new Float32Array(W * H).fill(-Infinity) };
  drawJib(f, name, { turn: 0, out: out / 16, down: down / 16, wound: 0, back }, k * 2 * Math.PI / TURNS, A, H - 70, 0, 2);
  s = crop(shrink({ w: W, h: H, ox: -A, oy: 70 - H, col: f.FB, dep: f.FD }, 2, true)); if (kept.size >= MOST) kept.delete(kept.keys().next().value); kept.set(key, s); return s;
}

/** The rail it lifts, at heading th, k: its rise a unit; as sprite of one pixel a unit, and straight into a frame. */
export function railSprite(fresh, th, k) {
  const n = ((Math.round(th / PI * TURNS) % TURNS) + TURNS) % TURNS, up = Math.round(k * 16), key = `rail ${fresh} ${n} ${up}`; let s = kept.get(key); if (s) return s;
  const W = 80, H = 80, f = { W, H, FB: new Uint32Array(W * H), FD: new Float32Array(W * H).fill(-Infinity) }; drawRail(f, fresh, n * PI / TURNS, up / 16, W / 2, H / 2, 0, 2);
  s = crop(shrink({ w: W, h: H, ox: -W / 2, oy: -H / 2, col: f.FB, dep: f.FD }, 2, true)); if (kept.size >= MOST) kept.delete(kept.keys().next().value); kept.set(key, s); return s;
}
export const drawRail = (frame, fresh, th, k, x, y, d, S) => drawLive(frame, loose(fresh, k, S), th, x, y, d, S, PALETTE);

// ---- shadows on the ground ----
const SUN = [-LG[0] / LG[2], -LG[1] / LG[2]];
/** The shadow of bars [[x0, y0, z0, x1, y1, z1, half width]] (world units from the middle, z over the ground), as Frame.shadow takes it. */
function barsShadow(bars, S) {
  const L = bars.map(([x0, y0, z0, x1, y1, z1, r]) => { const a = [x0 + SUN[0] * z0, y0 + SUN[1] * z0], b = [x1 + SUN[0] * z1, y1 + SUN[1] * z1]; return { a, b, r }; });
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const { a, b, r } of L) for (const [X, Y] of [a, b]) { a0 = Math.min(a0, X - Y - r * 2); a1 = Math.max(a1, X - Y + r * 2); b0 = Math.min(b0, (X + Y) / 2 - r); b1 = Math.max(b1, (X + Y) / 2 + r); }
  const ox = Math.floor(a0 * S), oy = Math.floor(b0 * S), w = Math.ceil(a1 * S) - ox, h = Math.ceil(b1 * S) - oy, on = new Uint8Array(w * h);
  for (const { a, b, r } of L) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, u = [a[0] - a[1], b[0] - b[1]], v = [(a[0] + a[1]) / 2, (b[0] + b[1]) / 2];
    const x0 = Math.max(0, Math.floor((Math.min(...u) - 2 * r) * S) - ox), x1 = Math.min(w, Math.ceil((Math.max(...u) + 2 * r) * S) - ox), y0 = Math.max(0, Math.floor((Math.min(...v) - r) * S) - oy), y1 = Math.min(h, Math.ceil((Math.max(...v) + r) * S) - oy);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const sx = (ox + x + 0.5) / S, sy = (oy + y + 0.5) / S, X = sy + sx / 2 - a[0], Y = sy - sx / 2 - a[1], f = Math.max(0, Math.min(1, (X * dx + Y * dy) / l2)), p = X - f * dx, q = Y - f * dy; if (p * p + q * q <= r * r) on[y * w + x] = 1; }
  }
  return { w, h, ox, oy, on };
}
/** What the crane throws on the ground, its engine at heading th; h: how high the engine's middle lies over it. */
export function jibShadow(pose, th, h, S) {
  const a = th + pose.turn, c = Math.cos(a), s = Math.sin(a), H = head(pose), k = hookAt(pose), p = (x, z) => [c * x, s * x, Math.max(0, z + h)];
  return barsShadow([[...p(-6, 15.4), ...p(-3, 15.4), 1.7], [...p(-3, 15.7), ...p(12.1, 16.4), 1.3], [...p(12, 16.4), ...p(H.x, H.z), 0.7], [...p(k.x, k.z), ...p(k.x, H.z), 0.35]], S);
}
/** The same of a rail that hangs h over the ground. */
export function railShadow(th, h, S) { const c = Math.cos(th) * RAIL.len / 2, s = Math.sin(th) * RAIL.len / 2; return barsShadow([[-c, -s, h, c, s, h, 0.45]], S); }
