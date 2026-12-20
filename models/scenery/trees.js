// Trees and bushes from the demo (demo/ashby.html): a round broadleaf tree of overlapping
// lumpy balls, a three-tier pine and a flowering bush. Drawn into the terrain chunks
// (render/trees.js), not baked into the atlas.
import { P, box, cylZ, cone, sph, hash, hash3 } from '../../render/voxel.js';

/** Broadleaf tree; big 0..2 makes it taller and wider. leaf: 'leaf' (green) or 'leafA' (yellow). */
export function tree(seed, big = 0, leaf = 'leaf') {
  const r = k => hash(seed, k), pr = [cylZ(0, 0, 1.2, -2, 8 + big * 2, 'trunk'), box(-0.4, 3, -0.4, 0.4, 7, 7.8, 'trunk')];
  const cz = 12 + big * 3, R = 5 + big * 1.4, bl = [[0, 0, cz, R], [0, 0, cz + R * 0.6, R * 0.66]];
  for (let k = 0; k < 4; k++) { const a = r(k) * 6.28 + k * 1.57, d = R * 0.6; bl.push([Math.cos(a) * d, Math.sin(a) * d, cz - 1.5 + r(k + 9) * 3, R * 0.68]); }
  for (const [x, y, z, rr] of bl) {
    pr.push(P([x - rr - 1, y - rr - 1, z - rr - 1, x + rr + 1, y + rr + 1, z + rr + 1], (X, Y, Z) => {
      const n = rr + 0.9 * Math.sin(X * 1.7 + seed) * Math.sin(Y * 1.9) * Math.sin(Z * 1.5 + seed);
      return (X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2 <= n * n;
    }, leaf));
  }
  return pr;
}

/** Pine: trunk and three cones. */
export const pine = s => [cylZ(0, 0, 0.9, -2, 6, 'trunk'), cone(0, 0, 3.5, 12, 5.6 + hash(s, 1), 1, 'pine'),
  cone(0, 0, 8.5, 17, 4.5, 0.6, 'pine'), cone(0, 0, 13.5, 22 + hash(s, 2) * 3, 3.3, 0, 'pine')];

/** Low bush with a few flowers (flower: a flower material). */
export const bush = (s, flower) => {
  const m = (X, Y, Z) => (hash3(X * 2, Y * 2, Z * 2) > 0.9 ? flower : 'leafB');
  return [sph(0, 0, 2.4, 3.2, m), sph(2.2, 1.2, 2, 2.4, m)];
};
