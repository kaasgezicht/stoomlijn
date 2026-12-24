// The tender of 01 118 in full detail (PLAN §70): a riveted tank, a narrower bunker with ribs, a rack of fire irons and a heap of
// coal, lettering, ladder and lamps behind, two bogies with their springs. Its wheels are drawn live.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { rod, cylY } from './motion.js';
import { both, side, every, rivets, letters, pipe, coalHeap } from './plates.js';

export const TENDER_GEAR = { yw: 3.5, small: [-7.8, 7.6].flatMap(c => [c - 2.6, c + 2.6]).map(x => [x, 2.2, 10]) };
const F = 13.4, H = 13, TOP = 16.6, NUM = '01 118';

export function dr01Tender(S = 4) {
  const f = S > 2, ink = letters(NUM), cs = [-7.8, 7.6];
  const skin = (X, Y, Z) => {
    if (X < -F + 0.2) return f && ink(Y + 1.1, Z - 10.4) ? 'sigyellow' : f && (rivets(Y, Z - 12.4) || rivets(Y, Z - 6.8)) ? 'rivet' : 'soot';
    if (!f) return Math.abs(X + 4.4) < 0.25 || Math.abs(X - 4.6) < 0.25 ? 'rivet' : 'soot';
    if (Z > H - 0.25) return Math.abs(Y) > 4.85 || X < 0.4 - F ? 'rivet' : rivets(X, Math.abs(Y) - 4.5) || rivets(Y, X + 6.2) || rivets(Y, X + 12.7) ? 'rivet' : 'black';
    const seam = [-4.5, 4.5].some(x => Math.abs(X - x) < 0.1); if (seam) return 'coal';
    return rivets(X, Z - 12.4) || rivets(X, Z - 6.8) || [-12.9, -5, -4, 4, 5, 12.6].some(x => rivets(Z, X - x)) ? 'rivet' : 'soot';
  };
  // the table of weights: short lines of white, no two alike
  const table = (X, Y, Z) => { const row = Math.floor(Z / 0.5); return every(Z, 0.5, 0.25) && ((Math.floor(X / 0.25) * 7 + row * 5) % 11) > 3 ? 'ash' : 'soot'; };
  const out = [
    box(-F, F, -2.4, 2.4, 2.9, 5.6, 'coal'), box(-F - 0.4, F + 0.4, -5, 5, 5.5, 6.2, 'verm'), box(-F, F - 0.4, -5.1, 5.1, 6.2, H, skin),
    box(-5.4, F - 0.8, -4, -3.7, H, TOP, 'soot'), box(-5.4, F - 0.8, 3.7, 4, H, TOP, 'soot'), P([-6.4, -4, H, -5, 4, TOP], (X, Y, Z) => X > -6.4 + (Z - H) * 0.35, 'soot'), box(F - 1.1, F - 0.8, -4, 4, H, TOP + 0.6, 'soot'),       // the bunker's walls
    ...coalHeap(-5.1, F - 1.1, 3.7, H, TOP + 1.5, 3),
    box(-12.2, -8.2, -1.6, 1.6, H, H + 0.8, 'soot'), box(-12.4, -8, -1.8, 1.8, H + 0.7, H + 1, (X, Y) => (X < -12.15 || X > -8.25 || Math.abs(Y) > 1.55 || Math.abs(X + 10.2) < 0.13 ? 'rivet' : 'black')), ...(f ? [cylY(-8, H + 1.05, 0.16, -1.6, 1.6, 'ash')] : []), cylZ(-6.9, 3, 0.5, H, H + 0.7, 'rivet'), cylZ(-6.9, -3, 0.5, H, H + 0.7, 'rivet'),        // water filler, vents
    box(-F - 0.6, -F, -5.2, 5.2, 3.7, 6.3, 'verm'), box(-F - 1.2, -F - 0.6, -0.3, 0.3, 4.6, 5.5, 'iron'), ...pipe([[-F - 1.2, 0, 5], [-F - 1.4, 0, 4.2], [-F - 1.1, 0, 3]], 0.22, 'iron'), box(F, F + 0.8, -0.5, 0.5, 3.6, 4.6, 'iron'),
    ...both(s => [
      box(-5.4, F - 0.8, ...side(s, 3.9, 4.25), TOP - 0.3, TOP, 'rivet'), ...Array.from({ length: 7 }, (_, i) => -4.4 + i * 2.6).map(x => box(x - 0.15, x + 0.15, ...side(s, 4, 4.25), H, TOP, 'rivet')),               // ribs
      ...pipe([[-4.6, s * 4.75, TOP - 0.9], [F - 1.6, s * 4.75, TOP - 0.9]], f ? 0.14 : 0.25, 'ash'), ...pipe([[-4.6, s * 4.75, H + 0.7], [F - 1.6, s * 4.75, H + 0.7]], f ? 0.14 : 0.25, 'ash'), ...[-4.4, 0.8, 6, 11.2].map(x => box(x - 0.12, x + 0.12, ...side(s, 4.2, 4.9), H, TOP - 0.7, 'rivet')),      // rack
      ...(f ? [box(0.4, 1.4, ...side(s, 5.05, 5.2), 10.2, 11.4, (X, Y, Z) => (X > 0.65 && X < 1.15 && Z > 10.45 && Z < 11.15 ? 'verm' : 'white')), box(s > 0 ? -10.4 : 7.2, s > 0 ? -7.2 : 10.4, ...side(s, 5.05, 5.15), 7.4, 10.2, table)] : [box(1, 2, ...side(s, 5, 5.3), 10.5, 11.5, 'white')]),
      cylX(s * 3.5, 5.1, 0.95, -F - 0.9, -F - 0.6, 'verm'), cylX(s * 3.5, 5.1, 0.62, -F - 1.7, -F - 0.8, 'verm'), cylX(s * 3.5, 5.1, 1.42, -F - 2.1, -F - 1.7, 'soot'),
      cylX(s * 3.6, 8.2, 0.95, -F - 0.6, -F, 'soot'), cylX(s * 3.6, 8.2, 0.7, -F - 0.8, -F - 0.6, 'lamp'), ...pipe([[-F - 0.8, s * 1.5, 4.6], [-F - 1.2, s * 1.5, 4], [-F - 1, s * 1.4, 2.4]], f ? 0.2 : 0.3, 'coal'),
      ...(f ? pipe([[-F - 0.15, s * 5.25, 6.6], [-F - 0.15, s * 5.25, H + 0.6]], 0.15, 'band') : []), box(-F + 0.2, -F + 1.7, ...side(s, 5, 5.6), 3, 3.3, 'verm'), box(-F + 0.2, -F + 0.5, ...side(s, 5, 5.3), 3, 5.6, 'verm'),            // grab irons, steps
      box(F - 1.9, F - 0.4, ...side(s, 5, 5.6), 3, 3.3, 'verm'), box(F - 0.7, F - 0.4, ...side(s, 5, 5.3), 3, 5.6, 'verm'),
    ]),
    ...(f ? [-2.7, -1.6].flatMap(y => pipe([[-F - 0.3, y, 6.3], [-F - 0.3, y, H + 0.3]], 0.13, 'steel')).concat([7.2, 8.4, 9.6].flatMap(z => pipe([[-F - 0.3, -2.7, z], [-F - 0.3, -1.6, z]], 0.12, 'steel'))) : []),      // ladder
  ];
  for (const s of [1, -1]) for (const c of cs) {
    const y = (a, b) => side(s, a, b);
    out.push(P([c - 4.5, y(4.05, 4.4)[0], 2.6, c + 4.5, y(4.05, 4.4)[1], 4.7], (X, Y, Z) => { const u = Math.abs(X - c); return u < 1.4 ? Z > 2.6 : u < 3.6 ? Z > 3.5 : Z > 3; }, 'verm'));             // side frame
    for (const x of [c - 2.6, c + 2.6]) out.push(box(x - 0.75, x + 0.75, ...y(4.1, 4.85), 1.5, 3.1, 'verm'), box(x - 0.5, x + 0.5, ...y(4.8, 5.05), 1.75, 2.75, 'spoke'), ...(f ? [box(x - 0.15, x + 0.15, ...y(5, 5.15), 2.1, 2.4, 'steel')] : []),       // axle boxes
      rod(x - 1.5, 3.35, x, 3.75, ...y(4.35, 4.8), 0.24, 'rivet'), rod(x + 1.5, 3.35, x, 3.75, ...y(4.35, 4.8), 0.24, 'rivet'));                                      // leaf springs
    for (const x of [c - 0.65, c + 0.65]) out.push(cylZ(x, s * 4.7, 0.48, 1.9, 4, (X, Y, Z) => (every(Z, 0.5, 0.2) ? 'coal' : 'verm')));                                 // coil springs
    out.push(box(c - 1.4, c + 1.4, ...y(4.2, 5.2), 1.55, 1.95, 'verm'), box(c - 1.3, c + 1.3, ...y(4.2, 5.1), 4, 4.3, 'verm'));
  }
  return out;
}
