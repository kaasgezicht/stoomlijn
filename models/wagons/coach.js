// Four-wheeled chocolate-and-cream coaches (the demo's coach), about 1.9 tiles over buffers, in
// three kinds (PLAN §20): 'third' (the demo's), 'brake' (a brake third: the guard's compartment at
// the +x end with a lookout on each side and a tail lamp) and 'first' (fewer, wider windows and a
// lined waist). phase 0..1 turns the wheels through one spoke spacing (the spokes repeat every
// eighth of a turn, so 4 frames make them roll); phase 0 is the demo's coach exactly.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { wheel } from '../kit.js';

export function coach(kind = 'third', phase = 0) {
  const guard = X => kind === 'brake' && X > 5.2;
  const body = (X, Y, Z) => {
    if (Z < 9.6) return Math.abs(Z - 9.25) < 0.3 || (kind === 'first' && Math.abs(Z - 7.4) < 0.25) ? 'brass' : 'choc';
    if (Z > 14.4) return 'choc';
    if (Math.abs(Y) > 4) {
      if (guard(X)) return (Math.abs(X - 9.6) < 0.8 || Math.abs(X - 6.6) < 0.7) && Z > 10.5 && Z < 13.8 ? 'glass' : 'cream';   // guard's door and a droplight
      if (kind === 'first') { const u = ((X + 13.5) % 6.75 + 6.75) % 6.75; if (u > 1.1 && u < 5.6 && Z > 10.3 && Z < 13.9) return 'glass'; }
      else { const u = ((X + 13.5) % 5.3 + 5.3) % 5.3; if (u > 1.2 && u < 4.1 && Z > 10.5 && Z < 13.8) return 'glass'; }
    }
    if (Math.abs(X) > 13 && Math.abs(Y) < 2.4 && Z > 10.5 && Z < 13.6) return 'glass';
    return 'cream';
  };
  const pr = [box(-13, 13, -3, 3, 1.5, 4.5, 'black'), box(-13.5, 13.5, -4.6, 4.6, 4.5, 15, body),
    P([-13.9, -5, 15, 13.9, 5, 17.1], (X, Y, Z) => Y * Y + (Z - 7) ** 2 <= 10.1 * 10.1, 'roof'),
    box(-13.2, 13.2, 4.6, 5.1, 4, 4.6, 'black'), box(-13.2, 13.2, -5.1, -4.6, 4, 4.6, 'black')];        // footboards
  for (const x of [-9, -3.3, 3.3, 9]) pr.push(cylZ(x, 0, 0.6, 16.4, 17.7, 'black'));                 // lamp tops
  for (const y of [-3, 3]) pr.push(cylX(y, 4.2, 0.55, 13.5, 14.9, 'iron'), cylX(y, 4.2, 0.95, 14.9, 15.3, 'iron'),
    cylX(y, 4.2, 0.55, -14.9, -13.5, 'iron'), cylX(y, 4.2, 0.95, -15.3, -14.9, 'iron'));
  pr.push(box(13.3, 14, -4.6, 4.6, 2.6, 4.8, 'black'), box(-14, -13.3, -4.6, 4.6, 2.6, 4.8, 'black')); // buffer beams
  if (kind === 'brake') {
    for (const s of [-1, 1]) pr.push(box(7.4, 11.8, s > 0 ? 4.6 : -5.6, s > 0 ? 5.6 : -4.6, 9.8, 14.2, (X, Y, Z) => (Z > 11 && Z < 13.4 && Math.abs(X - 9.6) < 1.4 ? 'glass' : 'choc')));   // lookouts
    pr.push(cylX(2.2, 11.4, 0.7, 13.5, 14.3, 'red'));                                                   // tail lamp
  }
  const ro = phase * Math.PI / 4;
  for (const y of [-3.6, 3.6]) pr.push(wheel(-8, y, 2.6, ro), wheel(8, y, 2.6, ro));
  return pr;
}
