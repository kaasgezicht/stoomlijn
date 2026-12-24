// What bridges, walls and portals are made of, seen close by (PLAN §90): how much lighter or darker stone, brick, timber and riveted steel are at a place on a face
// (u along it, v up or across it, in world units), for 1, 2 or 4 pixels a unit. At 1 only the courses; closer by every stone has its chiselled
// edge, some are split, bricks differ, timber has a grain, plates have rivets. In clumps, never as noise. Pure JS (chunk workers).
import { hash } from './voxel.js';

export const mod = (a, n) => ((a % n) + n) % n;
/** Soft patches a few units across, 0..1: soot, damp. */
export function patches(u, v, a, b) {
  const x = u / a, y = v / b, i = Math.floor(x), j = Math.floor(y); let p = x - i, q = y - j; p *= p * (3 - 2 * p); q *= q * (3 - 2 * q);
  return (hash(i, j) * (1 - p) + hash(i + 1, j) * p) * (1 - q) + (hash(i, j + 1) * (1 - p) + hash(i + 1, j + 1) * p) * q;
}

/** Blocks H high and L long in broken bond. */
export function ashlar(u, z, H, L, S, joint = S > 2 ? 0.3 : 0.5) {
  const row = Math.floor(z / H); let y = z - row * H, x = u + (row & 1) * L / 2, n = Math.floor(x / L), w = L, h = H, id = n * 4; x -= n * L;
  const px = 1 / S, kind = hash(n * 3 + 1, row * 5 + 2);
  if (kind < 0.34) { const a = L * (0.36 + kind * 0.8); if (x < a) w = a; else { x -= a; w = L - a; id++; } }                       // two short ones for a long one
  else if (kind > 0.86 && S > 2) { h = H / 2; if (y >= h) { y -= h; id += 2; } }                                           // or two thin ones
  if (x < joint || y < joint) return -0.27;
  const chip = hash(Math.floor(u / 1.1) + row * 7, Math.floor(z / 0.6));
  return (hash(id * 7 + 3, row * 11) - 0.5) * 0.2 + (y > h - px * 1.2 ? 0.1 : y < joint + px ? -0.08 : 0) + (x < joint + px ? 0.05 : x > w - px ? -0.07 : 0) + (S > 2 ? (chip < 0.1 ? -0.06 : chip > 0.95 ? 0.05 : 0) : 0) - Math.max(0, patches(u, z, 11, 7) - 0.6) * 0.3;
}

/** Bricks: at 4 pixels a unit with every joint, at 2 in double courses. */
export function bricks(u, z, S) {
  const H = S > 2 ? 1 : 2, L = 2 * H + (S > 2 ? 0.25 : 0), row = Math.floor(z / H), y = z - row * H, v = u + (row & 1) * L / 2, n = Math.floor(v / L), x = v - n * L, q = hash(n * 5 + 1, row * 3), line = S > 2 ? 0.25 : 0.5;
  return -Math.max(0, patches(u, z, 9, 13) - 0.52) * 0.42 + (y < line ? -0.13 : x < line ? -0.1 : (q - 0.5) * 0.13 + (q > 0.95 ? -0.15 : q < 0.05 ? 0.12 : 0));
}

/** Timber: u along the grain. */
export const grain = (u, v, S) => { const q = hash(Math.floor(v * S * 0.7) * 7 + 3, Math.floor(u / 2.6 + hash(Math.floor(v * S * 0.7), 5) * 3)); return q < 0.22 ? -0.12 : q > 0.86 ? 0.09 : 0; };

/** A riveted member: v from -h to h across it. */
export function rivets(u, v, h, S) {
  if (S < 4 || h < 0.45) return 0; const a = mod(u, 1.25);
  const rust = patches(u, v, 7, 3) > 0.8 ? -0.08 : 0; if (Math.abs(v - 0.1) < 0.13 && a < 0.25) return 0.2; return (Math.abs(v + 0.15) < 0.13 && a < 0.25 ? -0.16 : 0) + rust;
}
