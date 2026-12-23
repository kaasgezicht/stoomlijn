// The demo's coach, unchanged. It never runs in the game (coach.js does, PLAN §74): the atlas scene compares it pixel for pixel
// with what demo/ashby.html draws, as it does with loco.tank, to prove that the renderer still draws what it always drew.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { wheel } from '../kit.js';

export function demoCoach() {
  const body = (X, Y, Z) => {
    if (Z < 9.6) return Math.abs(Z - 9.25) < 0.3 ? 'brass' : 'choc';
    if (Z > 14.4) return 'choc';
    if (Math.abs(Y) > 4) { const u = ((X + 13.5) % 5.3 + 5.3) % 5.3; if (u > 1.2 && u < 4.1 && Z > 10.5 && Z < 13.8) return 'glass'; }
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
  for (const y of [-3.6, 3.6]) pr.push(wheel(-8, y, 2.6, 0), wheel(8, y, 2.6, 0));
  return pr;
}
