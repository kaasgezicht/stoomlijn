// The colliery (PLAN §25, §77): the winding house with its ropes up to the headframe, boilers under a tall chimney, the pit top
// where the cage gives out its tubs, the trestle to the bunker, the lamp room. Moving parts: models/bulk/, places in layout.js.
import { box, bar, both, cylZ, cylX, hall, vent, chimney, sign, heap, barrel, wallLamp, thin, win, tubway, bunker, flywheel } from './parts.js';
import { cylY } from '../../locos/motion.js';
import { MINE, TUB_Z, WHEEL_Z } from '../../bulk/layout.js';

const { shaft: { x: fx, y: fy }, bunker: B } = MINE.coalmine;

export function winder(S) {
  const b = { x0: -62, x1: -39, y0: -29, y1: -11 }, H = 18, R = 7, yc = (b.y0 + b.y1) / 2;
  const w = c => win(c, 4, 3, 9), eye = (q, u, z) => { if (q === 'r' || q === 'l') return undefined; const r = Math.hypot(u - yc, z - H - 1.4); return r > 1.8 ? undefined : r > 1.3 ? 'ashlar' : S >= 2 && (Math.abs(u - yc) < 0.14 || Math.abs(z - H - 1.4) < 0.14) ? 'paintW' : 'glass'; };
  return [...hall(S, { ...b, H, R, piers: [-61.4, -53.9, -47.1, -39.6], extra: eye, corner: null, on: { r: [w(-57.6), { ...w(-50.5) }, w(-43.4)], f: [{ ...w(-24.4), w: 2.6 }, { ...w(-15.6), w: 2.6 }, { t: 'door', c: yc, w: 3, h: 7.4, paint: 'paintG' }], b: [w(-25), w(-20), w(-15)] } }),
    ...vent(S, -56, -46, yc, H + R + 0.4), sign(S, 'COAL MINE', -50.5, b.y1 + 0.46, H - 2.4, 0.375, { bg: 'paintB', fg: 'paintW' }), ...wallLamp(S, -46.9, b.y1 + 0.4, 8), ...barrel(S, -40.4, b.y1 + 1.6)];
}

/** Two boilers side by side under a roof on iron posts, their fronts to the yard; coal to feed them; the chimney. */
export function boilers(S) {
  const out = [...chimney(S, -57, -5, 2.8, 61.6)], x0 = -52, x1 = -35, y0 = -9.6, y1 = -1.2, zc = 3.6;
  for (const x of [-47.6, -39.8]) {
    out.push(cylY(x, zc, 3, y0, y1 - 1, 'steelg'), ...(S >= 2 ? [y0 + 1.4, y0 + 4, y1 - 1.6].map(y => cylY(x, zc, 3.15, y, y + 0.4, 'castI')) : []), box(x - 3.6, x + 3.6, y0, y1 - 1.6, -1, 3, (X, Y, Z) => (S >= 4 && ((Z + 40) % 1) < 0.25 ? 'wallRd' : 'wallR')));
    out.push(cylY(x, zc, 3, y1 - 1.1, y1 - 0.6, 'castI'), ...both(d => [cylY(x + d * 1.25, 2.8, 0.85, y1 - 0.7, y1 - 0.3, 'soot'), box(x + d * 1.25 - 0.4, x + d * 1.25 + 0.4, y1 - 0.35, y1 - 0.2, 2.3, 2.3 + thin(S, 0.4), 'fire')]), ...(S >= 2 ? [cylY(x, 5.2, 0.5, y1 - 0.7, y1 - 0.3, 'brass'), box(x - 0.3, x + 0.3, y0 + 3, y0 + 3.6, 6.4, 8, 'brass')] : []));
  }
  for (const x of [x0 + 0.5, (x0 + x1) / 2, x1 - 0.5]) out.push(cylZ(x, y1, thin(S, 0.35), -1, 9.4, 'paintG'), ...(S >= 2 ? [cylZ(x, y1, 0.7, -1, 0.9, 'castI')] : []));
  out.push(box(x0, x1, y0 - 0.6, y0, -1, 11.6, (X, Y, Z) => (S >= 4 && ((Z + 40) % 1) < 0.13 ? 'wallRd' : 'wallR')), box(x0, x1, y1 - 0.3, y1 + 0.3, 8.8, 9.5, 'paintG'));
  const lean = (X, Y, Z) => { const t = 12 - (Y - y0 + 0.8) * 0.24; return Z <= t && Z > t - 0.7; }; out.push({ b: [x0 - 0.8, y0 - 0.8, 9, x1 + 0.8, y1 + 1.2, 12.2], f: lean, m: X => (S >= 2 && ((X + 60) % 1.5) < (S >= 4 ? 0.25 : 0.5) ? 'leadL' : 'lead'), n: () => [0, 0.24, 1] });
  out.push(cylX(y0 + 1, 7.4, 0.9, -56, -40, 'soot'));          // the flue to the chimney
  return [...out, ...wallLamp(S, -43.7, y1 + 0.3, 7.4), heap(S, -30, -6, 4.4, 3.4, 'coal', 'coal', 1)];
}

/** The headframe: baulks leaning in, braces, back stays, the wheels' platform with its rail, the pit top where tubs come out, ropes to the drum. */
export function headframe(S) {
  const out = [], H = WHEEL_Z, m = 'timberL', d = 'timberD', leg = (sx, sy, z) => [fx + sx * (7.4 - 4 * z / H), fy + sy * (7.4 - 3.6 * z / H), z], t = thin(S, 0.3);
  out.push(box(fx - 9, fx + 9, fy - 9, fy + 9, -2, 2.6, (X, Y, Z) => { const q = Math.max(Math.abs(X - fx), Math.abs(Y - fy)); return Z > -1 && q < 4.6 ? 'soot' : Z > 2 ? 'ashlar' : S >= 4 && ((Z + 40) % 1) < 0.25 ? 'wallRd' : 'wallR'; }), box(fx - 4.6, fx + 4.6, fy - 4.6, fy + 4.6, 0.7, 2.7, null));
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) out.push(bar(leg(sx, sy, 2), leg(sx, sy, H - 1), 0.85, m), box(leg(sx, sy, 2)[0] - 1.3, leg(sx, sy, 2)[0] + 1.3, leg(sx, sy, 2)[1] - 1.3, leg(sx, sy, 2)[1] + 1.3, 2.4, 3.6, 'castI'));
  const rings = [3, 14, 25, TUB_Z - 2, 45, H - 2]; for (const z of rings.slice(1)) for (const s of [-1, 1]) { const a = leg(-1, s, z), b = leg(1, s, z), c = leg(s, -1, z), e = leg(s, 1, z); out.push(box(a[0], b[0], a[1] - 0.45, a[1] + 0.45, z - 0.5, z + 0.5, m), box(c[0] - 0.45, c[0] + 0.45, c[1], e[1], z - 0.5, z + 0.5, m)); }
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const z = rings[i] + 0.6, Z = rings[i + 1] - 0.6; out.push(bar(leg(-1, s, z), leg(1, s, Z), t, d), bar(leg(1, s, z), leg(-1, s, Z), t, d), bar(leg(s, -1, z), leg(s, 1, Z), t, d), bar(leg(s, 1, z), leg(s, -1, Z), t, d)); }
  // the pit top: planks round the shaft, a rail, a hut's worth of boards at its back
  const ring = (X, Y) => (Math.abs(X - fx) < 3.6 && Math.abs(Y - fy) < 3.2 ? null : S >= 2 && ((Y + 60) % 1) < (S >= 4 ? 0.25 : 0.5) ? d : m); out.push(box(fx - 7.6, fx + 7, fy - 6.4, fy + 6.4, TUB_Z - 1.4, TUB_Z - 0.2, ring));
  for (const s of [-1, 1]) { out.push(box(fx - 7.6, fx + 7, fy + s * 6.2 - t, fy + s * 6.2 + t, TUB_Z + 2.6, TUB_Z + 2.6 + 2 * t, m)); for (let x = fx - 7.4; x < fx + 7.2; x += 3.6) out.push(box(x - t, x + t, fy + s * 6.2 - t, fy + s * 6.2 + t, TUB_Z - 0.4, TUB_Z + 2.8, m)); }
  out.push(box(fx - 7.6, fx - 7.1, fy - 6.4, fy + 6.4, TUB_Z - 0.4, TUB_Z + 3, m));
  // back stays, and the beams the wheels turn in
  for (const s of [-1, 1]) out.push(bar([fx - 23, fy + s * 5, 0], [fx - 3.4, fy + s * 3.6, H - 2], 0.9, m), box(fx - 24.4, fx - 21.6, fy + s * 5 - 1.4, fy + s * 5 + 1.4, -1, 1.4, 'ashlar'));
  for (const z of [14, 28, 41]) { const x = fx - 23 + 19.6 * z / (H - 2); out.push(box(x - 0.45, x + 0.45, fy - 5, fy + 5, z - 0.45, z + 0.45, d)); }
  out.push(box(fx - 5.2, fx + 5.2, fy - 5.4, fy + 5.4, H - 1.4, H - 0.3, (X, Y) => (Math.abs(Y - fy) > 1.4 && Math.abs(Y - fy) < 3.8 && Math.abs(X - fx) < 4 ? null : m)));
  for (const y of [-4.6, 0, 4.6]) out.push(box(fx - 1.4, fx + 1.4, fy + y - 0.5, fy + y + 0.5, H - 0.6, H + 0.7, 'castI'));
  const r = S < 2 ? 0.3 : t / 2; for (const s of [-1, 1]) { out.push(box(fx - 5.2, fx + 5.2, fy + s * 5.2 - r, fy + s * 5.2 + r, H + 2.2, H + 2.2 + 2 * r, 'castI')); for (const x of [-5, -1.7, 1.7, 5]) out.push(box(fx + x - r, fx + x + r, fy + s * 5.2 - r, fy + s * 5.2 + r, H - 0.4, H + 2.3, 'castI')); }
  if (S >= 2) for (const s of [-1, 1]) out.push(bar([fx - 2.4, fy + s * 2.6, H + 5], [-39.6, fy + s * 2.6, 21.6], S >= 4 ? 0.14 : 0.25, 'soot'));
  out.push(...wallLamp(S, fx, fy + 6.2, TUB_Z - 1.6), ...wallLamp(S, fx, fy + 5.4, H - 2.4));
  // a ladder up the front
  if (S >= 4) for (let z = 4; z < TUB_Z; z += 1) { const p = leg(1, 1, z); out.push(box(p[0] + 0.8, p[0] + 1.1, p[1] - 1.9, p[1] - 0.6, z, z + 0.25, 'castI')); }
  return out;
}
export const way = S => tubway(S, fx + 6.6, TUB_Z, B.x0 + 2, TUB_Z, fy);
export const hopper = S => [...bunker(S, B, { name: 'COAL' }), heap(S, 57.4, -27, 5.6, 5.6, 'spoil', 'soil', 4)];
/** The lamp room and offices: low, many windows, two stacks. */
export function lamps(S) {
  const b = { x0: -3, x1: 23, y0: -31, y1: -22.4 }, w = c => ({ c, z0: 3, w: 2.2, h: 4, head: 'gauged', arch: 0.3 });
  return [...hall(S, { ...b, H: 9.4, R: 4.6, on: { r: [w(0.4), w(4), { t: 'door', c: 8, w: 2.6, h: 6.8, paint: 'paintG' }, w(12), w(16), w(19.8)], f: [w(-26.8)], b: [w(-28.6), w(-25)] }, bands: [[8.6, 9.4, 'ashlar']] }), ...[2, 18].flatMap(x => [box(x - 0.8, x + 0.8, -27.5, -25.9, 12, 16.4, 'wallR'), box(x - 1.1, x + 1.1, -27.8, -25.6, 15.6, 16.2, 'ashlar'), cylZ(x, -26.7, 0.5, 16.2, 17.6, 'crest')]), sign(S, 'LAMP ROOM', 8, b.y1 + 0.02, 8, 0.25, { bg: 'paintW', fg: 'soot', rim: 'soot' })];
}
