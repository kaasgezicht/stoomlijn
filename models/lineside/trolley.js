// The crew's pump trolley (PLAN §48): a flat deck on four small wheels, a rocking pump handle, a tool chest
// and two men facing each other. x along the track, z from the rail head. ph 0..1: one stroke of the handle.
import { box, cylZ, sph, P } from '../../render/voxel.js';
import { bar } from '../wood/gantry.js';

export function crewTrolley(ph = 0) {
  const out = [], s = Math.sin(ph * 2 * Math.PI) * 1.1;
  for (const x of [-3, 3]) { out.push(box(x - 0.3, x + 0.3, -2.6, 2.6, 0.9, 1.4, 'black')); for (const y of [-2.4, 2.4]) out.push(P([x - 1.1, y - 0.4, 0, x + 1.1, y + 0.4, 2.2], (X, Y, Z) => Math.hypot(X - x, Z - 1.1) < 1.1, 'iron')); }
  out.push(box(-5, 5, -3, 3, 2, 3, X => (Math.floor(X + 20) % 2 ? 'timber' : 'wood')), box(-1.4, 1.4, 1, 2.8, 3, 4.6, 'red'));
  out.push(box(-0.5, 0.5, -0.8, 0.2, 3, 7, 'iron'), bar([-3, -0.3, 7 + s], [3, -0.3, 7 - s], 0.45, 'wood'));
  for (const d of [-1, 1]) {
    const x = d * 4, up = 7 - d * s;
    out.push(box(x - 0.8, x + 0.8, -1.3, 0.7, 3, 5.4, 'black'), cylZ(x, -0.3, 1.15, 5.2, 8.6, d < 0 ? 'cream' : 'ridge'), sph(x, -0.3, 9.6, 1, 'cream'), cylZ(x, -0.3, 1.3, 10.1, 10.9, 'black'));
    for (const y of [-1.4, 0.8]) out.push(bar([x, y, 8], [d * 2.9, y * 0.5 - 0.15, up], 0.4, d < 0 ? 'cream' : 'ridge'));
  }
  return out;
}
