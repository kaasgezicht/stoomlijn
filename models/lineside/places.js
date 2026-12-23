// A water tower and a coal stage beside the track (PLAN §47, §78), one tile each: what stands still, and the arm or chute that swings
// out over the track. x along the track, y across: the track lies on the next tile at +y (its middle at y = 16), z from the ground, which
// is rail height. S: pixels a unit; ph 0 (at rest) .. 1 (out over the track).
import { P, box, cylX, cylZ, sph, hash } from '../../render/voxel.js';
import { bar } from '../wood/gantry.js';
import { skin, slates, rubble } from '../sites/parts.js';
import { shell } from '../sites/walls.js';
import { louvre, words } from '../stations/base.js';
import { heap, wallLamp } from '../sites/works/parts.js';

const every = (v, n, w) => ((v % n) + n) % n < w, thin = (S, r) => Math.max(r, S >= 4 ? 0.14 : S >= 2 ? 0.25 : 0.4), two = f => [-1, 1].flatMap(f);
/** pipe: the swivel of the water arm; arm: its length; top: over a tender's coal; hinge: of the coal chute, len: its length. */
export const PLACE = { track: 16, top: 13, pipe: { y: 6.6, z: 22.4 }, hinge: { y: 5.6, z: 17.6 }, len: 9.4 };
const { track: T, pipe: Q, hinge: J } = PLACE;

/** The water tower: rough stone with corners and rings of red brick, an arched door, a round louvred window, a riveted tank on a cornice, ladder, gauge. */
export function waterTower(S) {
  const a = 5.4, y0 = -6.6, y1 = 4.2, yc = (y0 + y1) / 2, b = (y1 - y0) / 2, H = 18.4, out = [], ta = a + 0.9, tb = b + 0.9, TH = 8;
  const wall = (X, Y, Z) => {
    const side = a - Math.abs(X) < b - Math.abs(Y - yc), u = side ? Y - yc : X, l = side ? b : a, e = l - Math.abs(u), rr = Math.hypot(u, Z - 13), door = side ? X > 0 : Y > yc, w = 1.7, arch = Z < 6.4 ? Math.abs(u) : Math.hypot(u, Z - 6.4), brick = skin('red', u, Z, S);
    if (Z < 1.4) return 'wallB'; if (rr < 1.7) return louvre(Z, S, 'paintG'); if (rr < 2.7) return S >= 4 && every(Math.atan2(Z - 13, u), Math.PI / 9, 0.09) ? 'wallRd' : 'wallR';
    if (door && arch < w && Z > 0) return Z > 6.4 ? (S >= 2 && Math.abs(u) < 0.14 ? 'paintW' : 'glass') : Z > 6 ? 'paintW' : S >= 2 && every(u, 0.85, S >= 4 ? 0.2 : 0.4) ? 'paintGd' : 'paintG'; if (door && arch < w + 1) return brick;
    if (!door && arch < w && Z > 3) return Z < 3.6 ? 'ashlar' : S >= 2 && (Math.abs(u) < 0.14 || Math.abs(Z - 5.6) < 0.14) ? 'paintW' : 'glass'; if (!door && arch < w + 0.9 && Z > 3) return brick;
    if (e < (Math.floor(Z / 1.5) & 1 ? 1.5 : 0.9)) return brick; return rubble(u, Z, S);
  };
  out.push(...shell({ x0: -a, x1: a, y0, y1, z1: H, foot: -2 }, wall), box(-a - 0.4, a + 0.4, y0 - 0.4, y1 + 0.4, H - 1.4, H - 0.7, 'wallR'), box(-ta, ta, yc - tb, yc + tb, H - 0.7, H, 'ashlar'));
  // the tank: plates with ribs and rivets, rust along the seams, water under its open top with beams across
  out.push(box(-ta - 0.3, ta + 0.3, yc - tb - 0.3, yc + tb + 0.3, H, H + TH, (X, Y, Z) => {
    const ex = ta + 0.3 - Math.abs(X), ey = tb + 0.3 - Math.abs(Y - yc), e = Math.min(ex, ey), side = ex < ey, u = side ? Y - yc : X, v = Z - H; if (e > 0.8) return v > TH - 1.6 ? null : v > TH - 2 ? 'garterD' : 'steelgD';
    const rib = every(u + 1.65, 3.3, S >= 4 ? 0.4 : 0.6) || v < 0.6 || v > TH - 0.6; if (e < 0.3) return rib ? 'steelg' : null; if (S >= 4 && every(v, 1, 0.25) && Math.abs((((u + 1.65) % 3.3) + 3.3) % 3.3 - 0.75) < 0.14) return 'steelgD'; return hash(Math.floor(u / 1.1) + 7, side ? 3 : 5) < 0.12 && v < TH * (0.3 + 0.5 * hash(Math.floor(u / 1.1), 9)) ? 'oxide' : 'steelg'; }));
  for (const y of [yc - 2.2, yc + 2.2]) out.push(box(-ta, ta, y - 0.3, y + 0.3, H + TH - 1, H + TH - 0.4, 'castI'));
  // the gauge: a float's cord over a pulley to a pointer on a painted board; a ladder up the side
  out.push(box(-1.5, -0.3, y1 + 1.2, y1 + 1.6, H + 0.8, H + TH - 0.6, (X, Y, Z) => (S >= 2 && every(Z, 1, S >= 4 ? 0.25 : 0.5) && X > -0.9 ? 'soot' : 'paintW')), box(-1.7, -0.1, y1 + 1.5, y1 + 1.8, H + 4.6, H + 5.1, 'verm'), cylX(y1 + 1, H + TH + 0.4, 0.6, -1.1, -0.7, 'castI'));
  for (const s of [-1, 1]) { const x = s * (ta + 0.7); if (S >= 2) { for (const y of [-5.4, -4]) out.push(box(x - 0.14, x + 0.14, y - 0.14, y + 0.14, 0, H + TH + 1.6, 'castI')); for (let z = 1; z < H + TH; z += S >= 4 ? 1 : 2) out.push(box(x - 0.14, x + 0.14, -5.4, -4, z, z + 0.28, 'castI')); } }
  // the main that comes down from the tank to the swivel, its valve
  out.push(cylZ(0, Q.y, 0.75, 0, Q.z - 0.4, 'paintG'), ...[0, 9.6].map(z => cylZ(0, Q.y, 1.15, z, z + 0.8, 'paintG')), cylZ(0, Q.y, 1.2, Q.z - 1.2, Q.z - 0.4, 'castI'), box(-0.7, 0.7, y1, Q.y, Q.z - 2.6, Q.z - 1.2, 'castI'), cylZ(1.8, Q.y, 0.2, 0, 5, 'castI'), cylZ(1.8, Q.y, 0.9, 4.6, 5, 'verm'));
  return [...out, ...wallLamp(S, 3.2, y1, 9.4)];
}
/** Its arm: a pipe with a stay, a counterweight, the leather bag at its end, along the track at rest. */
export function waterArm(S, ph = 0) {
  const a = ph * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), len = T - Q.y, at = (d, z) => [d * c, Q.y + d * s, z], z = Q.z, [ex, ey] = at(len, 0);
  return [bar(at(0, z + 0.4), at(len, z + 0.1), S >= 4 ? 0.65 : 0.8, 'paintG'), ...(S >= 2 ? [3, 6].map(d => sph(...at(d, z + 0.3), 0.85, 'castI')) : []), cylZ(0, Q.y, 1, z - 0.4, z + 1.4, 'paintG'), cylZ(0, Q.y, 0.45, z + 1.4, z + 5, 'paintG'), sph(0, Q.y, z + 5.4, 0.8, 'gilt'), bar([0, Q.y, z + 4.4], at(len * 0.8, z + 0.7), thin(S, 0.18), 'castI'), bar(at(0, z + 0.6), at(-3, z + 1), 0.4, 'castI'), sph(...at(-3.2, z + 1), 1, 'castI'),
    sph(ex, ey, z, 0.95, 'paintG'), P([ex - 1, ey - 1, z - 2.8, ex + 1, ey + 1, z], (X, Y, Z) => Math.hypot(X - ex, Y - ey) < 0.62 + 0.18 * Math.sin((z - Z) * 3) * (S >= 2), 'mahog', (X, Y) => [X - ex, Y - ey, 0]), cylZ(ex, ey, 0.95, z - 3, z - 2.5, 'brass')];
}

/** The coal stage: a brick base with arches to the track, a platform of planks with the coal behind boards, a slated roof on posts, a small crane's worth of tools. */
export function coalStage(S) {
  const z = J.z - 0.6, x = 7.2, y0 = -7.4, y1 = 5, out = [], yc = (y0 + y1) / 2, post = 'timberL', B = 12, say = words(S, 'LOCO COAL', 0.25);
  const wall = (X, Y, Z) => { const side = x - 0.4 - Math.abs(X) < Math.min(Y - y0, y1 - Y), u = side ? Y - yc : X, bay = side ? Math.abs(u) : Math.abs(Math.abs(u) - 3.4), w = side ? 2.9 : 2.4, r = Z < 6 ? bay : Math.hypot(bay, Z - 6); if (Z < 1.2) return 'wallB'; if (r < w) return null; if (r < w + 0.8) return S >= 4 && every(Z < 6 ? Z : Math.atan2(Z - 6, u) * 3, 1, 0.2) ? 'ashlarD' : 'ashlar'; if (Z > B - 0.8) return 'ashlar'; if (S >= 4 && !side && say(X, Z - 10.375)) return 'paintW'; return skin('red', u, Z, S); };
  out.push(...shell({ x0: -x + 0.4, x1: x - 0.4, y0, y1, z1: B, foot: -2 }, wall), box(-x + 1.4, x - 1.4, y0 + 1, y1 - 1.1, -1, B, (X, Y, Z) => (Math.min(x - 1.4 - Math.abs(X), y1 - 1.1 - Y) < 1.4 ? 'soot' : 'wallRd')));
  for (const X of [-6.4, -2.1, 2.1, 6.4]) for (const Y of [y0 + 0.8, y1 - 0.8]) out.push(box(X - 0.5, X + 0.5, Y - 0.5, Y + 0.5, B, z - 1, post)); for (const Y of [y0 + 0.8, y1 - 0.8]) for (const X of [-6.4, 2.1]) for (const s of [0, 1]) out.push(bar([X + s * 4.3, Y, B + 0.3], [X + (1 - s) * 4.3, Y, z - 1.2], thin(S, 0.25), 'timberD'));
  out.push(box(-x + 1, x - 1, y0 + 1.6, y1 - 1.6, B, z - 1, 'soot'), box(-x - 0.3, x + 0.3, y0 - 0.2, y1 + 0.6, z - 1, z, (X) => (S >= 2 && every(X, 1, S >= 4 ? 0.25 : 0.5) ? 'timberD' : 'timberL')));
  // the bin: boards between posts, open in the middle to the chute; the coal
  const plank = (X, Y, Z) => (S >= 2 && every(Z - z, 1.25, S >= 4 ? 0.25 : 0.45) ? 'wboardD' : 'wboard'), h = 5; out.push(box(-x, x, y0, y0 + 0.7, z, z + h, plank), ...two(s => [box(s * (x - 0.35) - 0.35, s * (x - 0.35) + 0.35, y0, y1 - 0.4, z, z + h, plank), box(s > 0 ? 2.6 : -x, s > 0 ? x : -2.6, y1 - 1, y1 - 0.3, z, z + h, plank), box(s * 2.6 - 0.3, s * 2.6 + 0.3, y1 - 1.2, y1 - 0.1, z, z + h + 0.6, 'castI')]));
  out.push(...[heap(S, 0, yc - 0.4, 9, 8, 'coal', 'coal', 5)].map(p => ({ ...p, b: [-x + 0.7, y0 + 0.7, z, x - 0.7, y1 - 1, z + 8.8], f: (X, Y, Z) => Math.abs(X) < x - 0.7 && p.f(X, Y, Z - z), m: 'coal' })));
  // the roof: slates on four posts with braces, a red ridge, a board along the eaves
  const top = z + 16.6, eave = z + 11.6, hw = (y1 - y0) / 2 + 1; for (const X of [-x + 0.4, x - 0.4]) for (const Y of [y0 + 0.4, y1 - 0.6]) out.push(box(X - 0.45, X + 0.45, Y - 0.45, Y + 0.45, z, eave + 0.6, 'paintG'), bar([X, Y, eave - 2.6], [X - Math.sign(X) * 2.8, Y, eave], thin(S, 0.28), 'paintG'));
  out.push(P([-x - 1, yc - hw, eave - 0.2, x + 1, yc + hw, top + 0.2], (X, Y, Z) => { const t = eave + (top - eave) * (1 - Math.abs(Y - yc) / hw); return Z < t && Z > t - 0.9; }, (X, Y, Z) => (Math.abs(X) > x + 0.6 ? 'paintW' : slates(X, Math.abs(Y - yc) * 1.3, S)), (X, Y) => [0, Math.sign(Y - yc) * 0.75, 1]), box(-x - 1, x + 1, yc - 0.45, yc + 0.45, top - 0.5, top + 0.35, 'crest'), ...two(s => [box(s * (x + 1) - 0.25, s * (x + 1) + 0.25, yc - 0.25, yc + 0.25, top, top + 1.8, 'paintW')]));
  for (const s of [-1, 1]) out.push(box(-x - 0.8, x + 0.8, yc + s * hw - 0.2, yc + s * hw + 0.2, eave - 1.2, eave + 0.2, (X, Y, Z) => (S >= 4 && Z < eave - 0.7 && every(X, 0.8, 0.3) ? null : 'paintG')));
  // two baskets, a shovel against the boards, a ladder, a lamp
  if (S >= 2) { for (const X of [-5.6, -4.1]) out.push(cylZ(X, y1 + 0.1, 0.65, z, z + 1.2, 'straw'), cylZ(X, y1 + 0.1, 0.45, z + 1.1, z + 1.5, 'coal')); for (const X of [5.5, 6.8]) out.push(box(X, X + 0.25, y1 + 0.5, y1 + 0.8, 0, z + 2.4, 'timberL')); for (let q = 1; q < z + 2; q += S >= 4 ? 1.1 : 2) out.push(box(5.5, 7, y1 + 0.5, y1 + 0.8, q, q + 0.3, 'timberL')); }
  return [...out, box(-0.5, 0.5, y1 - 1, y1, eave - 2.4, eave - 1.2, 'lamp'), box(-0.7, 0.7, y1 - 1.2, y1 + 0.2, eave - 1.3, eave - 0.9, 'castI')];
}
/** The angle of the coal chute (radians, up from level) when it is f of the way out. */
export const chuteUp = f => 1.25 * (1 - f) - 0.12;
/** The chute, hinged at the platform's edge, with ribs, chains and a lip; run 0 (empty) .. or coal sliding down it, q 0..1 a heap further. */
export function coalChute(S, ph = 0, q = null) {
  const up = chuteUp(ph), len = PLACE.len, c = Math.cos(up), s = Math.sin(up), e = S >= 4 ? 0.3 : 0.6, own = (Y, Z) => [(Y - J.y) * c + (Z - J.z) * s, (Z - J.z) * c - (Y - J.y) * s];
  return [P([-2.5, J.y - 1, J.z - 3, 2.5, J.y + len + 1, J.z + 12], (X, Y, Z) => { const [u, v] = own(Y, Z), x = Math.abs(X), w = 2.3 - 0.5 * u / len; if (u < 0 || u > len || x > w || v < -0.5) return false; if (x > w - e) return v < 1.9 + (S >= 2 && every(u, 3, 0.4) ? 0.25 : 0); if (q !== null && v < 0.5 + 0.9 * Math.max(0, Math.sin((u / 2.6 - q) * 2 * Math.PI)) * (1 - (X / 2.2) ** 2) + 0.3 * hash(Math.floor(X * 1.4) + 9, Math.floor((u - q * 2.6) * 1.4))) return true; return v < 0; },
    (X, Y, Z) => { const [u, v] = own(Y, Z), w = 2.3 - 0.5 * u / len; return Math.abs(X) > w - e ? (S >= 2 && (v > 1.6 || every(u, 3, 0.4)) ? 'castI' : 'steelg') : v > 0 ? 'coal' : 'lead'; }, (X, Y, Z) => { const [u, v] = own(Y, Z), w = 2.3 - 0.5 * u / len; return Math.abs(X) > w - e && v < 1.7 ? [Math.sign(X), 0, 0] : [0, -s, c]; }),
  cylX(J.y, J.z, 0.5, -2.9, 2.9, 'castI')];
}
