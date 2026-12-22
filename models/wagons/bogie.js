// The long wagons (PLAN §55), each on two four-wheeled bogies: a coach with a raised lantern roof, 'third' or 'first'
// (2.7 tiles over buffers); a timber wagon for two bundles end to end (2.55); a hopper with two hoppers (2.1). Frame and
// origin as the short ones; phase 0..1 turns the wheels through one spoke spacing. Where the crane, the chute and the
// doors work on them (`bays` in data/stock.json, tiles from the middle) is TIMBER_BAY and HOPPER_BAY here (a test compares).
import { P, box, cylZ } from '../../render/voxel.js';
import { wheel, buffers } from '../kit.js';
import { DECK_Z } from '../wood/gantry.js';

export const TIMBER_BAY = 9.6, HOPPER_BAY = 7.2;                       // world units

/** A bogie at x: side frames, bolster and four wheels. */
function bogie(x, r, ph, base = 2.9) {
  const ro = ph * Math.PI / 4, out = [box(x - 1, x + 1, -3, 3, 1.6, 4, 'black')];
  for (const s of [-1, 1]) {
    out.push(box(x - base - 1.4, x + base + 1.4, Math.min(s * 4.1, s * 4.5), Math.max(s * 4.1, s * 4.5), 2, 3.4, 'black'));
    for (const d of [-base, base]) out.push(wheel(x + d, s * 3.6, r, ro), box(x + d - 0.6, x + d + 0.6, Math.min(s * 4.3, s * 4.7), Math.max(s * 4.3, s * 4.7), 1.6, 2.8, 'iron'));
  }
  return out;
}
const ends = (x, z0 = 2.4) => [box(x - 0.6, x, -4.4, 4.4, z0, 4.8, 'black'), box(-x, 0.6 - x, -4.4, 4.4, z0, 4.8, 'black'), ...buffers(x, 1, 0.5, 0.9, 0.45, 0.9), ...buffers(-x, -1, 0.5, 0.9, 0.45, 0.9)];

export function longCoach(kind = 'third', ph = 0) {
  const first = kind === 'first', H = 19.4, step = first ? 5.6 : 4.4;
  const body = (X, Y, Z) => {
    if (Z < 9.6) return Math.abs(Z - 9.25) < 0.3 || (first && Math.abs(Z - 7.4) < 0.25) ? 'brass' : Math.abs(Math.abs(X) - 17.4) < 0.25 ? 'black' : 'choc';
    if (Z > 14.4) return 'choc';
    if (Math.abs(Y) > 4 && Math.abs(X) > 15.6) return Math.abs(Math.abs(X) - 17.4) < 1 && Z > 10.8 && Z < 13.6 ? 'glass' : 'choc';     // the end doors
    if (Math.abs(Y) > 4) { const u = ((X + 15.4) % step + step) % step; if (u > 0.9 && u < step - 0.7 && Z > 10.4 && Z < 13.8) return 'glass'; }
    if (Math.abs(X) > H - 0.5 && Math.abs(Y) < 1.6 && Z > 10 && Z < 13.8) return 'black';                                          // gangway
    return 'cream';
  };
  const pr = [box(-18, 18, -2.8, 2.8, 3.4, 4.6, 'black'), box(-H, H, -4.6, 4.6, 4.5, 15, body), box(-6.5, 6.5, -2.4, 2.4, 2, 3.6, 'black'), box(-5, 5, -4.2, -3.8, 2, 3.4, 'iron'), box(-5, 5, 3.8, 4.2, 2, 3.4, 'iron'),
    P([-H - 0.4, -5, 15, H + 0.4, 5, 16.6], (X, Y, Z) => Y * Y + (Z - 6.6) ** 2 <= 10 * 10, 'roof'),
    box(-H + 2, H - 2, -2, 2, 16.2, 17.7, (X, Y) => (Math.abs(Y) > 1.5 && ((X + 60) % 3) > 0.9 ? 'glass' : 'cream')),                // the lantern
    box(-H + 1.6, H - 1.6, -2.5, 2.5, 17.7, 18.3, 'roof')];
  for (const x of [-12, -4, 4, 12]) pr.push(cylZ(x, 0, 0.6, 18.3, 19.1, 'black'));
  for (const s of [-1, 1]) for (const x of [-17.4, 17.4]) pr.push(box(x - 1.4, x + 1.4, Math.min(s * 4.6, s * 5.2), Math.max(s * 4.6, s * 5.2), 3, 3.5, 'iron'));    // steps
  return [...pr, ...ends(H + 0.8), ...bogie(-12.6, 2.2, ph), ...bogie(12.6, 2.2, ph)];
}

export function longTimber(ph = 0) {
  const H = 19.4, out = [box(-H, H, -3, 3, 3, 3.8, 'black'), box(-H, H, -4.4, 4.4, 3.8, DECK_Z, X => (Math.abs(((X + 40) % 2.6) - 1.3) < 0.12 ? 'timber' : 'wood'))];
  for (const s of [-1, 1]) out.push(box(-9, 9, Math.min(s * 4, s * 4.3), Math.max(s * 4, s * 4.3), 2.2, 3.8, X => (Math.abs(X) > 7.6 || Math.abs(X) < 1 ? 'iron' : 'black')));     // truss
  for (const c of [-TIMBER_BAY, TIMBER_BAY]) for (const x of [c - 5.5, c + 5.5]) {
    out.push(box(x - 0.8, x + 0.8, -4.6, 4.6, DECK_Z - 0.3, DECK_Z + 0.3, 'timber'));
    for (const y of [-4.3, 4.3]) out.push(box(x - 0.35, x + 0.35, y - 0.35, y + 0.35, DECK_Z, DECK_Z + 8.6, 'iron'));
  }
  out.push(box(-1.6, 1.6, 4.4, 4.6, 3, 4.4, 'white'));
  return [...out, ...ends(H + 0.5), ...bogie(-12.8, 2.1, ph, 2.7), ...bogie(12.8, 2.1, ph, 2.7)];
}

const W = 4.6, Z0 = 3.4, KNEE = 7, RIM = 13.6, HALF = 14.8;
export function bigHopper(ph = 0) {
  const inside = (X, Z) => Math.abs(X) <= HALF && (Z >= KNEE || Math.abs(Math.abs(X) - HOPPER_BAY) <= 4.4 + (HALF - HOPPER_BAY - 4.4) * (Z - Z0) / (KNEE - Z0));
  const out = [box(-15.4, 15.4, -2.8, 2.8, 2.8, 4, 'black'), P([-HALF, -W, Z0, HALF, W, RIM], (X, Y, Z) => inside(X, Z), (X, Y, Z) => {
    if (Z > KNEE - 1 && Math.abs(X) < HALF - 0.9 && Math.abs(X) > 0.4 && Math.abs(Y) < W - 0.9) return Z < KNEE ? 'black' : null;       // hollow, a wall in the middle
    if (Z > RIM - 0.8) return 'steel';
    return Math.abs(((X + 60) % 4.2) - 2.1) < 0.35 ? 'black' : 'iron';
  })];
  for (const s of [-1, 1]) out.push(box(-2.6, 2.6, Math.min(s * W, s * (W + 0.4)), Math.max(s * W, s * (W + 0.4)), 9, 11, 'white'), box(-HALF, HALF, Math.min(s * W, s * (W + 0.25)), Math.max(s * W, s * (W + 0.25)), 7, 7.6, 'red'));
  for (const c of [-HOPPER_BAY, HOPPER_BAY]) out.push(box(c - 2.6, c - 0.3, -2.4, 2.4, 1.8, 3.4, 'steel'), box(c + 0.3, c + 2.6, -2.4, 2.4, 1.8, 3.4, 'steel'));
  return [...out, ...ends(15.6), ...bogie(-10.6, 2.1, ph, 2.5), ...bogie(10.6, 2.1, ph, 2.5)];
}
/** The load in one of its two hoppers: ph 0 .. 0.75 = a quarter full .. heaped over the rim. */
export function bigLoad(m, ph = 0) {
  const f = ph / 0.75, L = HALF - HOPPER_BAY - 0.4, base = KNEE + 0.6 + (RIM - 1 - KNEE) * f, top = 0.8 + 2.4 * f;
  return [P([-L, -W + 1, KNEE, L, W - 1, base + top + 1], (X, Y, Z) => Z <= base + top * (1 - (X / (L + 1)) ** 2) * (1 - (Y / W) ** 2) + 0.35 * Math.sin(X * 1.9) * Math.sin(Y * 2.3), m)];
}
