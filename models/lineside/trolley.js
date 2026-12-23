// The crew's pump trolley (PLAN §48, §74): a planked deck on four small wheels, a rocking pump handle on its stand, a tool
// chest with shovel and pick, a lamp, a red flag, and two men facing each other. x along the track, z from the rail head. ph 0..1: one
// stroke of the handle; S: pixels a unit.
import { box, cylX, cylZ, sph, P } from '../../render/voxel.js';
import { cylY } from '../locos/motion.js';
import { both, side, every, pipe } from '../locos/plates.js';

export function crewTrolley(ph = 0, S = 1) {
  const out = [], s = Math.sin(ph * 2 * Math.PI) * 1.1, f = S > 1, thick = 0.3;
  for (const x of [-3, 3]) {
    out.push(box(x - 0.25, x + 0.25, -2.6, 2.6, 0.9, 1.35, 'soot'));
    for (const y of [-2.4, 2.4]) out.push(P([x - 1.1, y - 0.4, 0, x + 1.1, y + 0.4, 2.2], (X, Y, Z) => Math.hypot(X - x, Z - 1.1) < 1.1, (X, Y, Z) => { const d = Math.hypot(X - x, Z - 1.1), a = Math.atan2(Z - 1.1, X - x) + ph * Math.PI / 2; return !f || d > 0.8 ? 'castI' : d < 0.3 || every(a, Math.PI / 2, 0.45) ? 'oxideL' : 'coal'; }));
  }
  out.push(box(-5, 5, -3, 3, 2.1, 3, X => (every(X + 20, 1, S > 2 ? 0.25 : 0.4) ? 'plankD' : Math.floor(X + 20) % 3 ? 'plank' : 'plankL')), ...(f ? both(q => [box(-5.1, 5.1, ...side(q, 2.9, 3.2), 1.6, 3, 'mahog')]) : []));
  // the chest, its lid and hasp; a shovel and a pick across the other side
  out.push(box(-1.5, 1.5, 1.1, 2.8, 3, 4.4, 'mahog'), box(-1.6, 1.6, 1, 2.9, 4.3, 4.6, f ? 'mahogD' : 'mahog'), ...(f ? [box(-0.2, 0.2, 2.8, 3, 3.8, 4.4, 'brass'), ...pipe([[-3.4, -2.4, 3.2], [2.2, -2.3, 3.2]], 0.18, 'cut'), box(2.2, 3.5, -2.8, -1.8, 3.05, 3.3, 'ash'), cylZ(4.5, 2.3, 0.55, 3, 4.6, 'soot'), cylZ(4.5, 2.3, 0.3, 4.6, 5, 'castI'), cylX(2.3, 3.8, 0.32, 5, 5.15, 'lamp')] : []));
  // the red flag that a gang puts out behind it, on a stick at the corner
  if (f) out.push(cylZ(-4.6, -2.5, 0.2, 3, 9.6, 'ash'), P([-4.6, -2.7, 6.8, -1.4, -2.3, 9.6], null, 'verm'));
  // the stand, two braced legs, and the beam that rocks on it with a crossbar at each end
  out.push(...(f ? [-0.9, 0.9].flatMap(x => pipe([[x, -0.3, 3], [0, -0.3, 6.9]], 0.32, 'castI')) : [box(-0.3, 0.3, -0.6, 0, 3, 7, 'iron')]), cylY(0, 7, 0.4, -0.7, 0.1, f ? 'brass' : 'iron'), ...pipe([[-3, -0.3, 7 + s], [3, -0.3, 7 - s]], thick, f ? 'castI' : 'wood'));
  for (const d of [-1, 1]) {
    const x = d * 4, up = 7 - d * s, coat = d < 0 ? 'creamV' : 'oxideL', lean = f ? d * (up - 7) * -0.12 : 0;
    if (f) out.push(...pipe([[d * 2.95, -1.6, up], [d * 2.95, 1, up]], 0.3, 'cut'));
    out.push(...(f ? [-0.8, 0.2].flatMap(y => [...pipe([[x, y, 5.6], [x + d * 0.15, y, 3.4]], 0.62, 'overall'), box(x - d * 0.3 - 0.55, x - d * 0.3 + 0.55, y - 0.4, y + 0.4, 3, 3.45, 'soot')]) : [box(x - 0.55, x + 0.55, -1.1, 0.6, 3, 5.4, 'black')]),
      P([x - 1.2, -1.5, 5.2, x + 1.2, 0.9, 8.5], (X, Y, Z) => ((X - x - lean) / (f ? 1.14 : 0.8)) ** 2 + ((Y + 0.3) / 1.15) ** 2 < 1 - Math.max(0, Z - 7.9), coat, (X, Y) => [(X - x) * 1.6, Y + 0.3, 0.3]),
      ...(f && d > 0 ? [box(x - 0.95, x + 0.95, -0.8, -0.6, 5.4, 8.3, 'overall'), box(x - 0.95, x + 0.95, 0, 0.2, 5.4, 8.3, 'overall')] : []),
      sph(x + lean, -0.3, 9.35, 0.82, 'skin'), cylZ(x + lean, -0.3, 0.9, 9.75, 10.4, d < 0 ? 'soot' : 'choc'), ...(f ? [box(Math.min(x + lean, x + lean - d * 1.3), Math.max(x + lean, x + lean - d * 1.3), -0.95, 0.35, 9.7, 9.92, d < 0 ? 'soot' : 'choc')] : []));
    for (const y of [-1.4, 0.8]) { const h = [d * 2.95, y * 0.7, up]; out.push(...pipe([[x + lean, y, 7.9], ...(f ? [[x - d * 0.35, y * 1.15, (7.9 + up) / 2 - 0.25]] : []), h], f ? 0.33 : 0.27, coat), ...(f ? [sph(...h, 0.36, 'skin')] : [])); }
  }
  return out;
}
